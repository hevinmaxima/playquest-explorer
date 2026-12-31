import { accelerationOf } from './growth.ts';
import type { Game, Genre, HistoryPoint } from './types.ts';

/** Fresh Radar: new games, the ones that take off first. */
export const RADAR_DAYS = [7, 30, 90] as const;
export type RadarDays = (typeof RADAR_DAYS)[number];

export interface RadarQuery {
  days: RadarDays;
  /** Null for every genre. */
  genre: Genre | null;
}

export type RadarRow = Game & {
  /** This week's downloads compared to the week before, or null when that is not known yet. */
  acceleration: number | null;
};

/** What a random sample of the store says about new games. Null for a genre means all of them. */
export interface MarketRow {
  genre: Genre | null;
  sampled: number;
  /** New games a month: the likely range. */
  perMonth: [low: number, high: number];
  /** Share of games that reach 1,000 downloads within about three months, 0 to 1. */
  reach: number;
}

export interface Radar {
  /** The fastest ones; `total` may be more. */
  rows: RadarRow[];
  total: number;
  asOf: string;
  /** Null when there is no sample, or it is still being read. */
  market: { rows: MarketRow[]; sampledAt: string } | null;
}

export const RADAR_ROWS = 100;
const DAY = 86_400_000;
/** A measurement older than this says nothing about the present week. */
export const MEASURED_DAYS = 7;

/** Whether weekly growth was measured lately, rather than being worked out from the time since release. */
export const isMeasured = (g: Pick<Game, 'growthSource' | 'growthAsOf'>, asOf: string) =>
  g.growthSource === 'tracked' &&
  g.growthAsOf !== null &&
  Math.floor(Date.parse(g.growthAsOf) / DAY) >= Math.floor(Date.parse(asOf) / DAY) - MEASURED_DAYS;

/** Downloads a day: measured where possible, otherwise the average since release. */
export const paceOf = (g: Pick<Game, 'growthSource' | 'growthAsOf' | 'installsGained7d' | 'launchVelocity'>, asOf: string) =>
  isMeasured(g, asOf) ? g.installsGained7d / 7 : (g.launchVelocity ?? 0);

/** The first release day that still counts, in days since 1970. The library uses the same number. */
export const firstDay = (days: number, asOf: string) => Math.ceil((Date.parse(asOf) - days * DAY) / DAY);

export const toRow = (g: Game, history: readonly HistoryPoint[]): RadarRow => ({ ...g, acceleration: accelerationOf(history) });

/** For catalogs in memory. The library does the same in SQL, and a test keeps the two in step. */
export function radarOf(games: Iterable<Game>, { days, genre }: RadarQuery, asOf: string, historyOf: (appId: string) => readonly HistoryPoint[]): Radar {
  const from = firstDay(days, asOf);
  const found = [...games].filter((g) => g.released && Date.parse(g.released) / DAY >= from && (!genre || g.genre === genre));
  found.sort((a, b) => paceOf(b, asOf) - paceOf(a, asOf) || b.ratingCount - a.ratingCount || (a.appId < b.appId ? -1 : 1));
  return { rows: found.slice(0, RADAR_ROWS).map((g) => toRow(g, historyOf(g.appId))), total: found.length, asOf, market: null };
}

/* ---------- Estimates ---------- */

/** Fewer sampled games than this would be little better than a guess. */
const ENOUGH = 15;
/**
 * Games released between these many days before the sample was taken. Google's list is about a week or
 * two behind, so the newest ones would make the numbers too low.
 */
export const SAMPLE_WINDOW = { from: 104, to: 14 };
const MONTHS = (SAMPLE_WINDOW.from - SAMPLE_WINDOW.to) / 30;

/** `scale` is how many times larger Google's list is than the part that was sampled. */
export function marketOf(counts: { genre: Genre; games: number; reached: number }[], scale: number): MarketRow[] {
  const sum = (key: 'games' | 'reached') => counts.reduce((total, c) => total + c[key], 0);
  return [{ genre: null, games: sum('games'), reached: sum('reached') }, ...[...counts].sort((a, b) => b.games - a.games)]
    .filter((c) => c.games >= ENOUGH)
    .map(({ genre, games, reached }) => {
      // Two standard deviations of a count.
      const off = 2 * Math.sqrt(games);
      return { genre, sampled: games, perMonth: [((games - off) * scale) / MONTHS, ((games + off) * scale) / MONTHS], reach: reached / games };
    });
}
