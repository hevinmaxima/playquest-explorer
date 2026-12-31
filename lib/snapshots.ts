import type { Game, HistoryPoint } from './types.ts';

/**
 * The daily measurements kept in data/history, one file per month. Each game is a short list rather
 * than an object, because a month holds more than a thousand games for every day.
 */
export type Reading = [installs: number, ratings: number, rating: number | null, rank: number | null];

export interface Snapshots {
  /** Ratings and charts differ per country, so a history never mixes two. */
  country: string;
  /** Oldest first, one entry per day. */
  days: { date: string; games: Record<string, Reading> }[];
}

const DAY = 86_400_000;

/** Adds one day, replacing an earlier run of the same day, and drops days that are too old. */
export function addDay(snapshots: Snapshots, date: string, games: Record<string, Reading>, keepDays = 30): Snapshots {
  const oldest = new Date(Date.parse(date) - (keepDays - 1) * DAY).toISOString().slice(0, 10);
  const others = snapshots.days.filter((d) => d.date !== date && d.date >= oldest);
  return { ...snapshots, days: [...others, { date, games }].sort((a, b) => a.date.localeCompare(b.date)) };
}

/** Older files are deleted by the daily job. */
export const HISTORY_MONTHS = 12;
export const monthOf = (date: string) => date.slice(0, 7);

export function byMonth({ country, days }: Snapshots): Map<string, Snapshots> {
  const months = new Map<string, Snapshots>();
  for (const day of days) {
    const month = monthOf(day.date);
    if (!months.has(month)) months.set(month, { country, days: [] });
    months.get(month)!.days.push(day);
  }
  return months;
}

/** Files of another country, left over from before a change, are skipped. */
export function joinMonths(files: Snapshots[], country: string): Snapshots | null {
  const days = files.filter((f) => f.country === country).flatMap((f) => f.days);
  return days.length ? { country, days: days.sort((a, b) => a.date.localeCompare(b.date)) } : null;
}

export function historyOf(snapshots: Snapshots, appId: string): HistoryPoint[] {
  return snapshots.days.flatMap(({ date, games }) => {
    const reading = Object.hasOwn(games, appId) ? games[appId] : undefined;
    if (!reading) return [];
    const [installs, ratings, rating, rank] = reading;
    return [{ date, installs, ratings, rating, rank }];
  });
}

export const readingOf = (g: Game, rank: number | null): Reading => [g.realInstalls ?? g.installs, g.ratingCount, g.rating, rank];

/** One day per line, so that Git only has to store the lines that changed. */
export const stringifySnapshots = ({ country, days }: Snapshots) =>
  `{"country":${JSON.stringify(country)},"days":[\n${days.map((d) => JSON.stringify(d)).join(',\n')}\n]}\n`;

export function parseSnapshots(text: string): Snapshots {
  const value = JSON.parse(text) as Partial<Snapshots>;
  if (typeof value?.country !== 'string' || !Array.isArray(value.days)) throw new Error('Not a snapshots file');
  return { country: value.country, days: value.days };
}

/** public/data/games.json, written once a day by scripts/update-catalog.mjs. */
export interface CatalogFile {
  lastUpdatedAt: string;
  country: string;
  games: Game[];
}
