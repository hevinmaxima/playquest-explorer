import { gameplayDNAOf } from './dna.ts';
import { monetizationTierOf } from './monetization.ts';
import type { Game, Growth, HistoryPoint } from './types.ts';

const DAY = 86_400_000;
/** Snapshots are kept this long. */
export const HISTORY_DAYS = 30;
const WINDOW = 7;
/** Daily snapshots: anything up to a week back. */
const DAILY_WINDOW = { min: 0, max: WINDOW };
/** The library reads games less regularly. Under 3 days says too little, over 14 is no longer "this week". */
export const LIBRARY_WINDOW = { min: 3, max: 14 };
const NEW_DAYS = 30;
export const VIRAL_VELOCITY = 5_000;
const BREAKOUT_RATE = 25;
const BREAKOUT_GAIN = 25_000;

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / DAY);
const round1 = (n: number) => Math.round(n * 10) / 10;

export const daysSince = (released: string | null, asOf: string) =>
  released ? Math.max(0, daysBetween(released, asOf)) : null;

/** Released within the last 30 days and downloaded at least 5,000 times a day since. */
export function isViralRelease(g: Pick<Game, 'released' | 'launchVelocity'>, asOf: string) {
  if (!g.released || (g.launchVelocity ?? 0) < VIRAL_VELOCITY) return false;
  return (Date.parse(asOf) - Date.parse(g.released)) / DAY <= NEW_DAYS;
}

/** The release date is compared to today's, because a stored day count would be out of date. */
export const isBreakout = (
  g: Pick<Game, 'released' | 'launchVelocity' | 'growthRate7d' | 'installsGained7d'>,
  asOf: string,
) => (g.growthRate7d >= BREAKOUT_RATE && g.installsGained7d >= BREAKOUT_GAIN) || isViralRelease(g, asOf);

/** What can be said from a single measurement. */
export function firstReading(realInstalls: number | null, released: string | null, asOf: string): Growth {
  const daysSinceRelease = daysSince(released, asOf);
  const launchVelocity =
    realInstalls === null || daysSinceRelease === null ? null : Math.round(realInstalls / Math.max(daysSinceRelease, 1));
  const growth: Growth = {
    growthSource: 'none',
    growthAsOf: null,
    realInstalls,
    demoInstalls: false,
    growthWindowDays: 0,
    installsGained7d: 0,
    installsPerDayAvg: 0,
    growthRate7d: 0,
    ratingsGained7d: 0,
    rankChange7d: null,
    daysSinceRelease,
    launchVelocity,
    isBreakout: false,
    acceleration: null,
    chartRank: null,
  };
  return { ...growth, isBreakout: isBreakout({ ...growth, released }, asOf) };
}

/** The point nearest to a week before `last`, within the window. The older one wins a tie. */
function weekBefore(history: readonly HistoryPoint[], last: HistoryPoint, { min, max }: typeof DAILY_WINDOW) {
  let best: HistoryPoint | null = null;
  const off = (p: HistoryPoint) => Math.abs(daysBetween(p.date, last.date) - WINDOW);
  for (const p of history) {
    const days = daysBetween(p.date, last.date);
    if (days >= Math.max(min, 1) && days <= max && (!best || off(p) < off(best))) best = p;
  }
  return best;
}

/**
 * Compares the latest point with the one closest to 7 days earlier. When those are not exactly 7 days
 * apart, the weekly numbers are the pace in between, stretched or shrunk to a week.
 */
export function growthOf(
  history: readonly HistoryPoint[],
  released: string | null,
  source: 'tracked' | 'demo',
  window = DAILY_WINDOW,
): Growth {
  const last = history.at(-1);
  if (!last) throw new Error('A history needs at least one point');
  const earlier = weekBefore(history, last, window);
  if (!earlier && window.min > 0) return firstReading(last.installs, released, last.date);
  const base = earlier ?? last;
  const days = daysBetween(base.date, last.date);
  const weekly = days === 0 ? 0 : WINDOW / days;
  // Google sometimes corrects its counter downwards, which is not a loss of players.
  const gained = Math.max(0, last.installs - base.installs);
  const growth: Growth = {
    ...firstReading(last.installs, released, last.date),
    growthSource: source,
    growthAsOf: last.date,
    growthWindowDays: days,
    installsGained7d: Math.round(gained * weekly),
    installsPerDayAvg: days === 0 ? 0 : Math.round(gained / days),
    growthRate7d: base.installs > 0 ? round1(((gained * weekly) / base.installs) * 100) : 0,
    ratingsGained7d: Math.round((last.ratings - base.ratings) * weekly),
    rankChange7d: days > 0 && last.rank !== null && base.rank !== null ? base.rank - last.rank : null,
    acceleration: accelerationOf(history),
    chartRank: last.rank,
  };
  return { ...growth, isBreakout: isBreakout({ ...growth, released }, last.date) };
}

/** This week's downloads compared to the week before: 2 means twice as many. Null while that is unknown. */
export function accelerationOf(history: readonly HistoryPoint[]): number | null {
  const last = history.at(-1);
  const middle = last && weekBefore(history, last, LIBRARY_WINDOW);
  const first = middle && weekBefore(history, middle, LIBRARY_WINDOW);
  if (!first) return null;
  const pace = (from: HistoryPoint, to: HistoryPoint) => (to.installs - from.installs) / daysBetween(from.date, to.date);
  const before = pace(first, middle);
  return before > 0 ? round1(Math.max(0, pace(middle, last)) / before) : null;
}

const GROWTH_KEYS = Object.keys(firstReading(null, null, '2026-01-01')) as (keyof Growth)[];
const growthFields = (g: Growth) => Object.fromEntries(GROWTH_KEYS.map((key) => [key, g[key]])) as unknown as Growth;

/** Joins a store page, which has no history, with what the catalog knows. A real counter beats a simulated one. */
export function joinGrowth<T extends Growth>(page: T, known: Growth): T {
  const { realInstalls, launchVelocity, demoInstalls } = page;
  const counter = known.demoInstalls && realInstalls !== null && { realInstalls, launchVelocity, demoInstalls };
  return { ...page, ...growthFields(known), ...counter };
}

/** The facts on a store page, before anything is worked out from them. */
export type GameFacts = Omit<Game, keyof Growth | 'monetizationTier' | 'gameplayDNA' | 'installHistory' | 'insights' | 'voice'>;

export function completeGame(facts: GameFacts, realInstalls: number | null, asOf: string, description?: string): Game {
  return {
    ...facts,
    oneStarPct: facts.oneStarPct ?? null,
    ...firstReading(realInstalls, facts.released, asOf),
    monetizationTier: monetizationTierOf(facts),
    gameplayDNA: gameplayDNAOf(facts, description),
  };
}

/** Games saved by an older version lack the newer fields, and stored day counts grow stale. */
export function restoreGame(stored: GameFacts & Partial<Game>, asOf: string): Game {
  const game = stored.growthSource ? (stored as Game) : { ...completeGame(stored, null, stored.listedOn ?? asOf), ...stored };
  const { oneStarPct = null, acceleration = null, chartRank = null } = game;
  return { ...game, oneStarPct, acceleration, chartRank, daysSinceRelease: daysSince(game.released, asOf), isBreakout: isBreakout(game, asOf) };
}
