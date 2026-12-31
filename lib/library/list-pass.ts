import type { ListStatus } from '../settings.ts';
import type { Library } from './library.ts';

const DAY = 86_400_000;
/** Google's list is read again this long after the last pass was finished. */
export const PASS_EVERY = 7 * DAY;
const FILES_AT_ONCE = 40;

export interface ListNote {
  /** Passes that covered one whole edition of the list. */
  completed: number;
  finishedAt: number | null;
  /** The pass under way: the first file names the edition, which Google replaces every few days. */
  pass: { first: string; of: number; next: number } | null;
  /** How often an edition disappeared before the present pass was finished. */
  restarts: number;
  /** New apps that the passes after the first one have found. */
  found: number;
}

const NOTHING: ListNote = { completed: 0, finishedAt: null, pass: null, restarts: 0, found: 0 };
export const listNote = (library: Pick<Library, 'getMeta'>) => library.getMeta<ListNote>('list') ?? { ...NOTHING };

/** The owner allowed the present pass to go beyond the daily limit. Ends by itself with the pass. */
export const isListFree = (library: Pick<Library, 'getMeta'>) => library.getMeta<number>('freeList') === listNote(library).completed;

export function listStatus(library: Pick<Library, 'getMeta'>): ListStatus {
  const { completed, finishedAt, pass, restarts, found } = listNote(library);
  return {
    completed, restarts, found,
    nextAt: pass || finishedAt === null ? null : finishedAt + PASS_EVERY,
    read: pass?.next ?? 0,
    of: pass?.of ?? 0,
    free: isListFree(library),
  };
}

/** "…-00007-of-90498.xml.gz", in the same edition as the first file. */
const fileAt = (first: string, i: number) =>
  /-\d{5}-of-/.test(first) ? first.replace(/-\d{5}-of-/, `-${String(i).padStart(5, '0')}-of-`) : null;
const isGone = (error: unknown) => [404, 410].includes((error as { status?: number })?.status ?? 0);

/**
 * Finds new apps by comparing Google's full list with what it held before. The first pass only
 * remembers the ids. In every later one, an id that was never seen is an app that was just added.
 */
export class ListPass {
  private index: string[] | null = null;
  private readonly library: Library;
  private readonly source: { sitemapIndex(): Promise<string[]>; sitemapFile(url: string): Promise<string[]> };
  private readonly now: () => number;

  constructor(library: Library, source: ListPass['source'], now: () => number) {
    this.library = library;
    this.source = source;
    this.now = now;
  }

  due(): boolean {
    const { pass, finishedAt } = listNote(this.library);
    return pass !== null || finishedAt === null || this.now() - finishedAt >= PASS_EVERY;
  }

  /** Reads the next few files. `priority` says how soon a new app should be opened. */
  async step(priority: (appId: string) => number) {
    const note = listNote(this.library);
    if (!note.pass) {
      this.index = await this.source.sitemapIndex();
      if (this.index.length === 0) throw new Error('The list is empty');
      note.pass = { first: this.index[0]!, of: this.index.length, next: 0 };
    }
    const { pass } = note;
    let lists: string[][];
    try {
      const urls = await this.urls(pass);
      lists = await Promise.all(urls.map((url) => this.source.sitemapFile(url)));
    } catch (error) {
      if (!isGone(error)) throw error;
      const index = await this.source.sitemapIndex();
      // The current edition should be complete, so this is some other problem.
      if (index.length === 0 || index[0] === pass.first) throw error;
      this.index = index;
      this.library.setMeta('list', { ...note, restarts: note.restarts + 1, pass: { first: index[0]!, of: index.length, next: 0 } } satisfies ListNote);
      return;
    }
    // Together, so that a crash can never leave a new app marked as seen but not queued.
    this.library.transaction(() => {
      const unseen = this.library.markSeen(lists.flat());
      if (note.completed > 0) {
        note.found += unseen.length;
        this.library.enqueue(unseen.map((appId) => ({ appId, priority: priority(appId) })));
      }
      pass.next += lists.length;
      const done = pass.next >= pass.of;
      this.library.setMeta(
        'list',
        done ? { ...note, completed: note.completed + 1, finishedAt: this.now(), pass: null, restarts: 0 } : note,
      );
    });
  }

  private async urls({ first, next, of }: NonNullable<ListNote['pass']>): Promise<string[]> {
    const numbers = Array.from({ length: Math.min(FILES_AT_ONCE, of - next) }, (_, i) => next + i);
    if (fileAt(first, 0)) return numbers.map((i) => fileAt(first, i)!);
    this.index ??= await this.source.sitemapIndex();
    if (this.index[0] !== first) throw Object.assign(new Error('That edition is gone'), { status: 404 });
    return numbers.map((i) => this.index![i]!);
  }
}
