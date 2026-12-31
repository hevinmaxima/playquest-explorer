import { genreLabel } from './format.ts';
import { ENOUGH_GAMES, isMeasured, LIMITS, quantile } from './insights.ts';
import type { Game, Genre } from './types.ts';
import { TOPIC_IDS, usable, type Topic } from './voice.ts';

/** The Market page: how genres and game styles compare, from games whose growth was really measured. */
export type MarketBy = 'genre' | 'style';

/** What players of many games talk about: the share of their recent reviews, 0 to 1. */
export interface CrowdVoice {
  games: number;
  reviews: number;
  topics: Record<Topic, number>;
}

export interface MarketLine {
  /** A genre id, or the name of a game style. */
  id: string;
  label: string;
  games: number;
  /** Weekly growth of the game in the middle, in percent. */
  growth: number;
  /** New downloads of all these games in a week. */
  downloads: number;
  rating: number | null;
  /** Share of games with a weak rating, 0 to 1. */
  unhappy: number;
  /** Share of the new downloads that goes to the 5 biggest winners, 0 to 1. */
  topShare: number;
  /** Null until the reviews of enough games were read. */
  voice: CrowdVoice | null;
  /** Why there may be room for a new game, or null. */
  opening: string[] | null;
}

export interface Market {
  /** Fastest growing first. */
  lines: MarketLine[];
  /** What the lines are compared with: the line in the middle. */
  middle: { growth: number; rating: number } | null;
  measured: number;
  /** All of these games together, to compare a line with. */
  voice: CrowdVoice | null;
}

/** What the page gets. */
export interface MarketAnswer extends Market {
  asOf: string;
  /** First day with measurements. */
  since: string | null;
  /** New games a month in each genre: the likely range, from the random sample. */
  newGames: Partial<Record<Genre, [low: number, high: number]>>;
}

const TOP = 5;
/** Above this, a few games own the genre. */
const DOMINATED = 0.5;
/** Growing this much faster than the middle is more than noise. */
const FASTER = 1.25;

function crowdOf(games: Game[]): CrowdVoice | null {
  const voices = games.flatMap((g) => usable(g.voice) ?? []);
  if (voices.length < ENOUGH_GAMES) return null;
  const reviews = voices.reduce((sum, v) => sum + v.reviews, 0);
  const share = (t: Topic) => voices.reduce((sum, v) => sum + (v.topics[t] ?? 0), 0) / reviews;
  return { games: voices.length, reviews, topics: Object.fromEntries(TOPIC_IDS.map((t) => [t, share(t)])) as Record<Topic, number> };
}

function lineOf(id: string, by: MarketBy, games: Game[]): Omit<MarketLine, 'opening'> {
  const gains = games.map((g) => g.installsGained7d).sort((a, b) => b - a);
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const downloads = sum(gains);
  return {
    id,
    label: by === 'genre' ? genreLabel(id as Genre) : id,
    games: games.length,
    growth: quantile(games.map((g) => g.growthRate7d), 0.5)!,
    downloads,
    rating: quantile(games.flatMap((g) => g.rating ?? []), 0.5),
    unhappy: games.filter((g) => g.rating !== null && g.rating <= LIMITS.weakRating && g.ratingCount >= LIMITS.ratings).length / games.length,
    topShare: downloads > 0 ? sum(gains.slice(0, TOP)) / downloads : 0,
    voice: crowdOf(games),
  };
}

export function marketLines(games: Iterable<Game>, by: MarketBy, asOf: string): Market {
  const groups = new Map<string, Game[]>();
  const measured: Game[] = [];
  for (const g of games) {
    if (!isMeasured(g, asOf)) continue;
    measured.push(g);
    for (const id of by === 'genre' ? [g.genre] : g.gameplayDNA) {
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id)!.push(g);
    }
  }
  const lines = [...groups].filter(([, list]) => list.length >= ENOUGH_GAMES).map(([id, list]) => lineOf(id, by, list));
  const growth = quantile(lines.map((l) => l.growth), 0.5);
  const rating = quantile(lines.flatMap((l) => l.rating ?? []), 0.5);
  const middle = growth === null || rating === null ? null : { growth, rating };
  const openingOf = (l: (typeof lines)[number]) =>
    middle && l.rating !== null && l.downloads > 0 && l.growth >= middle.growth * FASTER && l.growth > 0 && l.rating < middle.rating && l.topShare < DOMINATED
      ? [
          `Grows ${l.growth}% a week, others ${middle.growth}%`,
          `Rated ${l.rating.toFixed(1)}, others ${middle.rating.toFixed(1)}`,
          `The top 5 take only ${Math.round(l.topShare * 100)}% of new downloads`,
        ]
      : null;
  return {
    lines: lines.map((l) => ({ ...l, opening: openingOf(l) })).sort((a, b) => b.growth - a.growth || b.downloads - a.downloads),
    middle,
    measured: measured.length,
    voice: crowdOf(measured),
  };
}
