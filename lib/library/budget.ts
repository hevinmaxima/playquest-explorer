import type { Library } from './library.ts';

/** What was downloaded on one day, in the library's notes so that a restart does not forget it. */
export interface Usage {
  day: string;
  bytes: number;
}

/** The computer's own calendar day, because that is when people expect a daily limit to start again. */
export function localDay(time: number) {
  const d = new Date(time);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function nextMidnight(time: number) {
  const d = new Date(time);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
}

export function usedToday(notes: Pick<Library, 'getMeta'>, now: number): number {
  const usage = notes.getMeta<Usage>('usage');
  return usage?.day === localDay(now) ? usage.bytes : 0;
}

/** Keeps the collector within the daily download limit. A limit of null only counts. */
export class Budget {
  private readonly notes: Pick<Library, 'getMeta' | 'setMeta'>;
  private readonly limit: number | null;
  private readonly now: () => number;

  constructor(notes: Pick<Library, 'getMeta' | 'setMeta'>, limit: number | null, now: () => number = Date.now) {
    this.notes = notes;
    this.limit = limit;
    this.now = now;
  }

  used = () => usedToday(this.notes, this.now());
  exhausted = () => this.limit !== null && this.used() >= this.limit;
  resetsAt = () => nextMidnight(this.now());

  spend(bytes: number) {
    if (bytes > 0) this.notes.setMeta('usage', { day: localDay(this.now()), bytes: this.used() + bytes } satisfies Usage);
  }
}
