import { DAY } from '../filters.ts';
import type { Budget } from './budget.ts';
import { train, type Guess } from './guess.ts';
import { PRIORITY, type Library, type PageResult } from './library.ts';
import { isListFree, listNote, ListPass } from './list-pass.ts';

/** Where pages come from. Replaced by a fake in tests. */
export interface PageSource {
  page(appId: string): Promise<Omit<PageResult, 'appId'>>;
  sitemapIndex(): Promise<string[]>;
  sitemapFile(url: string): Promise<string[]>;
  isBusy(error: unknown): boolean;
}

export interface CollectorStatus {
  /**
   * watching: new games that are due. listing: Google's full list. fresh: apps that were added to it.
   * resting: the daily download limit is used up.
   */
  phase: 'starting' | 'watching' | 'listing' | 'fresh' | 'sampling' | 'following' | 'searching' | 'waiting' | 'resting' | 'done';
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
  /** Pages to read before the first, long pass through Google's list, so that a new library is useful soon. */
  listAfter?: number;
  /** Without one, nothing is counted or limited. */
  budget?: Budget;
  /** Everything downloaded so far, in bytes. */
  traffic?: () => number;
  now?: () => number;
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  onStatus?: (status: CollectorStatus) => void;
}

const REFRESH_AFTER = 14 * DAY;
/** Below this priority it pays to look at more of the sitemap for better candidates first. */
const GOOD_CANDIDATE = 0.4;
const FILES_AT_ONCE = 40;
/** Enough for a first estimate; a new library should soon move on to popular games. */
const FIRST_SAMPLE = 60;
const SAMPLE_AT_ONCE = 20;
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
 *  1. Reads new games again when they are due, to see which ones take off.
 *  2. Once a week, looks through Google's list of all pages for apps that were added, and opens those.
 *  3. Reads a small random sample of the store, which makes the estimates possible.
 *  4. Follows the links on every game page. This finds connected, popular games very quickly.
 *  5. Opens everything else on the list, likely games first.
 * It rests when the daily download limit is used up. All progress is in the library, so it can stop at any moment and carry on later.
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
  private sampled = false;

  private readonly library: Library;
  private readonly source: PageSource;
  private readonly options: Required<Omit<CollectorOptions, 'onStatus' | 'budget' | 'traffic'>> & CollectorOptions;
  private readonly list: ListPass;
  private counted = 0;

  constructor(library: Library, source: PageSource, options: CollectorOptions) {
    this.library = library;
    this.source = source;
    this.options = { sampleFiles: 260, listAfter: 3000, now: Date.now, sleep: wait, ...options };
    this.list = new ListPass(library, source, this.options.now);
  }

  async run(signal: AbortSignal) {
    const { library, options } = this;
    this.startedAt = this.lastFlush = options.now();
    this.report();
    library.pruneReadings(options.now());
    library.enqueueStale(options.now() - REFRESH_AFTER);
    // Without the list there are still links to follow; it is tried again on the next start.
    this.files = await this.source.sitemapIndex().catch(() => []);
    this.restartWalkIfOld();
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
    const before = library.getMeta<{ files: number }>('sample')?.files ?? 0;
    const wanted = Math.min(before === 0 ? Math.min(options.sampleFiles, FIRST_SAMPLE) : options.sampleFiles, this.files.length) - before;
    if (wanted <= 0) return;
    // Spread evenly, from a different place each time.
    const step = this.files.length / wanted;
    const start = before === 0 ? 0 : Math.random() * step;
    const picked = Array.from({ length: wanted }, (_, i) => this.files[Math.floor(start + i * step)]!);
    // All or nothing: a partial sample would make every estimate too low.
    const appIds: string[] = [];
    for (let i = 0; i < picked.length; i += SAMPLE_AT_ONCE)
      appIds.push(...(await Promise.all(picked.slice(i, i + SAMPLE_AT_ONCE).map((url) => this.source.sitemapFile(url)))).flat());
    library.transaction(() => {
      library.enqueue(appIds.map((appId) => ({ appId, priority: PRIORITY.sample })), true);
      library.setMeta('sample', { files: before + picked.length, of: this.files.length, at: options.now() });
    });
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
      const { budget } = this.options;
      if (budget?.exhausted()) {
        // The owner may have allowed the list to be read regardless.
        if (this.wantsList() && isListFree(this.library)) {
          await this.readList();
          continue;
        }
        this.flush();
        this.phase = 'resting';
        this.report();
        await this.options.sleep(Math.min(Math.max(1, budget.resetsAt() - this.options.now()), 5000), signal);
        continue;
      }
      const appId = await this.next(signal);
      if (!appId) {
        // Only a break: the daily limit was reached, or the list could not be read. The loop above waits.
        if (!signal.aborted && (this.isPaused() || this.options.budget?.exhausted())) continue;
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
        const busy = this.source.isBusy(error);
        // Growing games come first, so one that cannot be read would be asked for again and again.
        if (!busy) this.library.postpone(appId, this.options.now() + 3_600_000);
        this.slowDown(busy);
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
      const due = this.library.dueWatched(this.options.now(), 200 + this.inFlight.size).filter((id) => !this.inFlight.has(id));
      if (due.length) {
        this.phase = 'watching';
        this.buffer = due;
        continue;
      }
      const candidates = this.library.nextInQueue(200 + this.inFlight.size).filter((c) => !this.inFlight.has(c.appId));
      const best = candidates[0]?.priority ?? 0;
      if (this.wantsList() && best < PRIORITY.asked && (candidates.length === 0 || this.isStarted())) {
        await this.readList();
        if (this.isPaused() || this.options.budget?.exhausted()) return null;
        continue;
      }
      if (!this.sampled) {
        // Tried once per start. Without a sample there are only no estimates.
        await (this.refilling ??= this.takeSample().catch(() => {}).finally(() => {
          this.sampled = true;
          this.refilling = null;
        }));
        continue;
      }
      if (best < GOOD_CANDIDATE && this.filesLeft() > 0) {
        await (this.refilling ??= this.readSitemap().finally(() => (this.refilling = null)));
        if (this.isPaused()) return null;
        continue;
      }
      if (candidates.length === 0) return null;
      const isFresh = best >= PRIORITY.fresh && best < PRIORITY.asked;
      this.phase = isFresh ? 'fresh' : best >= PRIORITY.sample ? 'sampling' : best >= PRIORITY.known ? 'following' : 'searching';
      this.buffer = candidates.map((c) => c.appId);
    }
    return null;
  }

  private filesRead = () => this.library.getMeta<number>('filesRead') ?? 0;
  private filesLeft = () => Math.max(0, this.files.length - this.filesRead());

  private learn() {
    if (this.untilRetrain > 0) return;
    const { games, others } = this.library.examples(EXAMPLES);
    this.guess = train(games, others);
    this.untilRetrain = RETRAIN_EVERY;
  }

  /** Later passes find what is new, so they never wait. */
  private isStarted = () => {
    const { completed, pass } = listNote(this.library);
    return completed > 0 || pass !== null || this.library.size() - this.library.listedGames() >= this.options.listAfter;
  };
  /** A break that is over does not count, even when nothing was read since. */
  private isPaused = () => (this.retryAt ?? 0) > this.options.now();
  private wantsList = () => this.files.length > 0 && this.list.due();

  /** One step of the weekly pass. All workers wait for the same one. */
  private readList(): Promise<void> {
    return (this.refilling ??= this.listStep().finally(() => (this.refilling = null)));
  }

  private async listStep() {
    // The first pass only remembers ids, so there is nothing to put in order.
    if (listNote(this.library).completed > 0) this.learn();
    const free = isListFree(this.library);
    this.count();
    this.phase = 'listing';
    try {
      await this.list.step((appId) => PRIORITY.fresh + this.guess(appId) / 2);
      this.failures = 0;
      this.retryAt = null;
    } catch (error) {
      this.failures = Math.max(this.failures, this.options.parallel * 2);
      this.slowDown(this.source.isBusy(error));
    }
    this.count(free);
    this.report();
  }

  /** Adds what was downloaded since the last time to today's use. */
  private count(free = false) {
    const { budget, traffic } = this.options;
    if (!budget || !traffic) return;
    const total = traffic();
    if (!free) budget.spend(total - this.counted);
    this.counted = total;
  }

  private async readSitemap() {
    this.learn();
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
    this.count();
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
