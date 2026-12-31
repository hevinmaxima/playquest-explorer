import { formatCompact, formatInstalls } from './format.ts';
import type { Game, Genre } from './types.ts';
import { usable } from './voice.ts';

/** Conclusions about a game that no single number shows. Each one always comes with its reasons. */
export const INSIGHTS = {
  hype: 'Hype vs Reality',
  unhappy: 'Unhappy Demand',
  rising: 'Rising Early',
  retention: 'Likely High Retention',
} as const;
export type InsightId = keyof typeof INSIGHTS;
export const INSIGHT_IDS = Object.keys(INSIGHTS) as InsightId[];

export interface Insight {
  id: InsightId;
  reasons: string[];
}

/**
 * Every limit in one place. The library applies the same ones in SQL (lib/library/where.ts). Checked in
 * December 2026 against the 1,500 games of the daily job, so that each filter finds a few percent.
 */
export const LIMITS = {
  /** Growth measured longer ago than this says nothing about now. */
  measuredDays: 7,
  /** Fewer ratings than this can be friends of the studio. */
  ratings: 100,
  weakRating: 3.8,
  oneStarPct: 20,
  weeklyGain: 10_000,
  unhappy: { installs: 1_000_000, ratings: 1000 },
  rising: { days: 90, gain: 1000, acceleration: 2 },
  retention: { days: 365 },
  /** Recent reviews this far below the rating. They are usually half a star stricter, and 1 in 10 games gets here. */
  drop: 1.25,
  /** Of 150 reviews, how many must mention long-term play or giving up, and how much more often than the other. */
  voices: { mentions: 4, times: 2 },
} as const;

/** What is typical of a genre: the middle growth, and the ratings per 1,000 downloads of the top third. */
export type Benchmarks = Partial<Record<Genre, { growth: number; ratings: number }>>;
/** With fewer games there is no telling what is typical. */
export const ENOUGH_GAMES = 15;

export interface InsightContext {
  asOf: string;
  benchmarks: Benchmarks;
}

/** 4.7 − 3.45 is a hair under 1.25 for a computer. */
export const ROUNDING = 1e-9;

const DAY = 86_400_000;
const dayOf = (iso: string) => Math.floor(Date.parse(iso) / DAY);
const ageInDays = (g: Pick<Game, 'released'>, asOf: string) => (g.released ? (Date.parse(asOf) - Date.parse(g.released)) / DAY : null);

/** Whether weekly growth was really measured, and lately. Simulated growth never counts. */
export const isMeasured = (g: Pick<Game, 'growthSource' | 'growthAsOf'>, asOf: string) =>
  g.growthSource === 'tracked' && g.growthAsOf !== null && dayOf(g.growthAsOf) >= dayOf(asOf) - LIMITS.measuredDays;

/** The value that this share of the sorted values does not exceed; 0.5 is the middle. */
export function quantile(values: number[], share: number): number | null {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.ceil((sorted.length - 1) * share)]! : null;
}

export interface BenchmarkRow {
  genre: Genre;
  growthRate7d: number;
  ratingCount: number;
  /** Google's exact counter. */
  exactInstalls: number;
}

const ratingsPerThousand = (ratings: number, installs: number) => (ratings * 1000) / installs;

/** From games whose growth is measured. */
export function benchmarksOf(rows: Iterable<BenchmarkRow>): Benchmarks {
  const genres = new Map<Genre, BenchmarkRow[]>();
  for (const row of rows) {
    if (row.exactInstalls <= 0) continue;
    if (!genres.has(row.genre)) genres.set(row.genre, []);
    genres.get(row.genre)!.push(row);
  }
  return Object.fromEntries(
    [...genres]
      .filter(([, list]) => list.length >= ENOUGH_GAMES)
      .map(([genre, list]) => [
        genre,
        {
          growth: quantile(list.map((r) => r.growthRate7d), 0.5)!,
          ratings: quantile(list.map((r) => ratingsPerThousand(r.ratingCount, r.exactInstalls)), 2 / 3)!,
        },
      ]),
  );
}

export function* benchmarkRows(games: Iterable<Game>, asOf: string): Generator<BenchmarkRow> {
  for (const g of games)
    if (isMeasured(g, asOf) && g.realInstalls)
      yield { genre: g.genre, growthRate7d: g.growthRate7d, ratingCount: g.ratingCount, exactInstalls: g.realInstalls };
}

const percent = (n: number) => `${Number(n.toFixed(1))}%`;

/** Null when it does not apply, or when too little is known to say. */
export function reasonsFor(id: InsightId, g: Game, { asOf, benchmarks }: InsightContext): string[] | null {
  if (!isMeasured(g, asOf)) return null;
  const gain = `+${formatCompact(g.installsGained7d)}`;
  const weak = g.rating !== null && g.rating <= LIMITS.weakRating;
  switch (id) {
    case 'hype': {
      if (g.installsGained7d < LIMITS.weeklyGain || g.ratingCount < LIMITS.ratings) return null;
      const recent = usable(g.voice);
      const signs = [
        ...(weak ? [`Only ${g.rating!.toFixed(1)} stars`] : []),
        ...((g.oneStarPct ?? 0) >= LIMITS.oneStarPct ? [`${Math.round(g.oneStarPct!)}% gave 1 star`] : []),
        ...(recent && g.rating !== null && g.rating - recent.average >= LIMITS.drop - ROUNDING
          ? [`Recent reviews average ${recent.average.toFixed(1)}, the rating says ${g.rating.toFixed(1)}`]
          : []),
      ];
      return signs.length ? [`${gain} downloads a week`, ...signs] : null;
    }
    case 'unhappy':
      if (!weak || g.installs < LIMITS.unhappy.installs || g.ratingCount < LIMITS.unhappy.ratings || g.installsGained7d < LIMITS.weeklyGain)
        return null;
      return [
        `${formatInstalls(g.installs)} downloads, still ${gain} a week`,
        `Only ${g.rating!.toFixed(1)} stars from ${formatCompact(g.ratingCount)} ratings`,
      ];
    case 'rising': {
      const age = ageInDays(g, asOf);
      if (age === null || age > LIMITS.rising.days || g.chartRank !== null || g.installsGained7d < LIMITS.rising.gain) return null;
      if ((g.acceleration ?? 0) < LIMITS.rising.acceleration) return null;
      return [`${g.acceleration!.toFixed(1)}× the downloads of the week before`, `${Math.floor(age)} days old and in no chart yet`];
    }
    case 'retention': {
      const age = ageInDays(g, asOf);
      const typical = benchmarks[g.genre];
      if (!typical || !g.realInstalls || age === null || age < LIMITS.retention.days || g.ratingCount < LIMITS.ratings) return null;
      const ratings = ratingsPerThousand(g.ratingCount, g.realInstalls);
      if (g.growthRate7d <= typical.growth) return null;
      const { loyal = 0, quitting = 0 } = usable(g.voice)?.topics ?? {};
      const { mentions, times } = LIMITS.voices;
      const staying = loyal >= mentions && loyal >= times * quitting;
      const leaving = quitting >= mentions && quitting > times * loyal;
      const engaged = ratings >= typical.ratings;
      if (!staying && (!engaged || leaving)) return null;
      return [
        `Still growing ${percent(g.growthRate7d)} a week, above the ${percent(typical.growth)} typical of its genre`,
        ...(engaged ? [`${ratings >= 10 ? Math.round(ratings) : Number(ratings.toFixed(1))} ratings per 1,000 downloads, in the top third of its genre`] : []),
        ...(staying ? [`${loyal} of ${g.voice!.reviews} recent reviews mention playing for a long time, ${quitting} mention giving up`] : []),
      ];
    }
  }
}

export const insightsOf = (g: Game, context: InsightContext): Insight[] =>
  INSIGHT_IDS.flatMap((id) => {
    const reasons = reasonsFor(id, g, context);
    return reasons ? [{ id, reasons }] : [];
  });

/** Adds the conclusions to a game that is about to be shown. */
export function withInsights<T extends Game>(g: T, context: InsightContext): T {
  const insights = insightsOf(g, context);
  return insights.length ? { ...g, insights } : g;
}
