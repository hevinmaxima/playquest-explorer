import { DAY } from '../filters.ts';
import { train, type Guess } from './guess.ts';
import { PRIORITY, type Library, type PageResult } from './library.ts';

/** Where pages come from. Replaced by a fake in tests. */
export interface PageSource {
  page(appId: string): Promise<Omit<PageResult, 'appId'>>;
  sitemapIndex(): Promise<string[]>;
  sitemapFile(url: string): Promise<string[]>;
  isBusy(error: unknown): boolean;
}

export interface CollectorStatus {
  phase: 'starting' | 'sampling' | 'following' | 'searching' | 'waiting' | 'done';
  /** Since this run started: pages read, and games found that no list had. */
  pages: number;
  added: number;
  perMinute: number;
  /** Progress through Google's list of all pages. */
  files: number;
  filesTotal: number;
  queue: number;
  /** When the collector will try again after Google asked it to slow down, or the network failed. */
  retryAt: number | null;
  updatedAt: number;
}

export interface CollectorOptions {
  parallel: number;
  sampleFiles?: number;
  now?: () => number;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  onStatus?: (status: CollectorStatus) => void;
}

const REFRESH_AFTER = 14 * DAY;
/** Below this priority it pays to look at more of the sitemap for better candidates first. */
const GOOD_CANDIDATE = 0.4;
const FILES_AT_ONCE = 40;
const RETRAIN_EVERY = 50_000;
const EXAMPLES = 200_000;

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done, { once: true });
  });

/**
 * Walks Google Play and fills the library.
 *  1. Reads a small random sample of the store, which makes the coverage estimates possible.
 *  2. Follows the links on every game page. This finds connected, popular games very quickly.
 *  3. Goes through Google's list of all pages, likely games first, to reach everything else.
 * All progress is in the library, so it can stop at any moment and carry on later.
 */
export class Collector {
  private files: string[] = [];
  private guess: Guess = train([], []);
  private untilRetrain = 0;
  private buffer: string[] = [];
  private inFlight = new Set<string>();
  private results: PageResult[] = [];
  private lastFlush = 0;
  private refilling: Promise<void> | null = null;
  private failures = 0;
  private retryAt: number | null = null;
  private added = 0;
  private startedAt = 0;
  private pages = 0;
  private phase: CollectorStatus['phase'] = 'starting';

  private readonly library: Library;
  private readonly source: PageSource;
  private readonly options: Required<Omit<CollectorOptions, 'onStatus'>> & Pick<CollectorOptions, 'onStatus'>;

  constructor(library: Library, source: PageSource, options: CollectorOptions) {
    this.library = library;
    this.source = source;
    this.options = { sampleFiles: 60, now: Date.now, sleep: wait, ...options };
  }

  async run(signal: AbortSignal) {
    const { library, options } = this;
    this.startedAt = this.lastFlush = options.now();
    this.report();
    library.enqueueStale(options.now() - REFRESH_AFTER);
    // Without the list there are still links to follow; it is tried again on the next start.
    this.files = await this.source.sitemapIndex().catch(() => []);
    this.restartWalkIfOld();
    if (!signal.aborted) await this.takeSample().catch(() => {});
    await Promise.all(Array.from({ length: options.parallel }, () => this.work(signal)));
    this.flush();
    this.report();
  }

  /** The list changes every day. A finished walk starts over after a week; known apps are skipped. */
  private restartWalkIfOld() {
    const finished = this.library.getMeta<number>('walkFinishedAt');
    if (finished === null || this.options.now() - finished < 7 * DAY) return;
    this.library.setMeta('filesRead', 0);
    this.library.setMeta('walkFinishedAt', null);
  }

  private async takeSample() {
    const { library, options } = this;
    if (library.getMeta('sample') || this.files.length === 0) return;
    const step = this.files.length / Math.min(options.sampleFiles, this.files.length);
    const picked = [...new Set(Array.from({ length: options.sampleFiles }, () => 0).map((_, i) => Math.floor(i * step)))]
      .filter((i) => i < this.files.length)
      .map((i) => this.files[i]!);
    // All or nothing: a partial sample would make every estimate too low.
    const lists = await Promise.all(picked.map((url) => this.source.sitemapFile(url)));
    library.enqueue(lists.flat().map((appId) => ({ appId, priority: PRIORITY.sample })), true);
    library.setMeta('sample', { files: picked.length, of: this.files.length });
  }

  private async work(signal: AbortSignal) {
    while (!signal.aborted) {
      const pause = (this.retryAt ?? 0) - this.options.now();
      if (pause > 0) {
        this.phase = 'waiting';
        this.report();
        await this.options.sleep(Math.min(pause, 5000), signal);
        continue;
      }
      const appId = await this.next(signal);
      if (!appId) {
        // Other workers may still turn up new links.
        if (this.inFlight.size > 0 && !signal.aborted) {
          await this.options.sleep(50, signal);
          continue;
        }
        if (!signal.aborted) this.phase = 'done';
        return;
      }
      try {
        const page = await this.source.page(appId);
        this.failures = 0;
        this.retryAt = null;
        this.pages++;
        this.results.push({ appId, ...page });
      } catch (error) {
        this.slowDown(this.source.isBusy(error));
      } finally {
        this.inFlight.delete(appId);
      }
      if (this.results.length >= 50 || this.options.now() - this.lastFlush > 1000) this.flush();
    }
  }

  /** The page stays in the queue. Repeated trouble means longer and longer breaks, up to 30 minutes. */
  private slowDown(busy: boolean) {
    this.failures++;
    if (!busy && this.failures < this.options.parallel * 2) return;
    if (this.retryAt && this.retryAt > this.options.now()) return;
    const level = busy ? this.failures : this.failures - this.options.parallel * 2;
    this.retryAt = this.options.now() + Math.min(30_000 * 2 ** Math.min(level, 6), 30 * 60_000);
  }

  private async next(signal: AbortSignal): Promise<string | null> {
    while (!signal.aborted) {
      const appId = this.buffer.shift();
      if (appId) {
        if (this.inFlight.has(appId)) continue;
        this.inFlight.add(appId);
        return appId;
      }
      this.flush();
      const candidates = this.library.nextInQueue(200 + this.inFlight.size).filter((c) => !this.inFlight.has(c.appId));
      const best = candidates[0]?.priority ?? 0;
      if (best < GOOD_CANDIDATE && this.filesLeft() > 0) {
        await (this.refilling ??= this.readSitemap().finally(() => (this.refilling = null)));
        if (this.retryAt) return null;
        continue;
      }
      if (candidates.length === 0) return null;
      this.phase = best >= PRIORITY.sample ? 'sampling' : best >= PRIORITY.known ? 'following' : 'searching';
      this.buffer = candidates.map((c) => c.appId);
    }
    return null;
  }

  private filesRead = () => this.library.getMeta<number>('filesRead') ?? 0;
  private filesLeft = () => Math.max(0, this.files.length - this.filesRead());

  private async readSitemap() {
    if (this.untilRetrain <= 0) {
      const { games, others } = this.library.examples(EXAMPLES);
      this.guess = train(games, others);
      this.untilRetrain = RETRAIN_EVERY;
    }
    const from = this.filesRead();
    const urls = this.files.slice(from, from + FILES_AT_ONCE);
    try {
      const lists = await Promise.all(urls.map((url) => this.source.sitemapFile(url)));
      // Always below links, which are almost certainly games.
      this.library.enqueue(
        lists.flat().map((appId) => ({ appId, priority: Math.min(this.guess(appId), PRIORITY.linked - 0.01) })),
      );
      this.library.setMeta('filesRead', from + urls.length);
      if (this.filesLeft() === 0) this.library.setMeta('walkFinishedAt', this.options.now());
    } catch (error) {
      this.failures = Math.max(this.failures, this.options.parallel * 2);
      this.slowDown(this.source.isBusy(error));
    }
  }

  private flush() {
    const batch = this.results;
    this.results = [];
    this.lastFlush = this.options.now();
    this.untilRetrain -= batch.length;
    this.added += this.library.savePages(batch, this.options.now());
    this.report();
  }

  private report() {
    const now = this.options.now();
    const minutes = Math.max((now - this.startedAt) / 60_000, 1 / 60);
    this.options.onStatus?.({
      phase: this.phase,
      pages: this.pages,
      added: this.added,
      perMinute: Math.round(this.pages / minutes),
      files: this.filesRead(),
      filesTotal: this.files.length,
      queue: this.library.queueLength(),
      retryAt: this.retryAt && this.retryAt > now ? this.retryAt : null,
      updatedAt: now,
    });
  }
}
