import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, filterGames } from '@/lib/filters';
import { benchmarksOf, insightsOf, reasonsFor, type InsightContext } from '@/lib/insights';
import { marketLines } from '@/lib/market';
import { toGame } from '@/lib/normalize';
import { restoreGame } from '@/lib/growth';
import type { Game } from '@/lib/types';
import { ctx, game } from './helpers';

const measured = (over: Partial<Game> = {}) =>
  game({ growthSource: 'tracked', growthAsOf: '2026-12-24', growthWindowDays: 7, realInstalls: 1_200_000, installsGained7d: 20_000, growthRate7d: 1, ...over });
const context: InsightContext = { asOf: ctx.asOf, benchmarks: { PUZZLE: { growth: 0.5, ratings: 4 } } };
const why = (id: Parameters<typeof reasonsFor>[0], over: Partial<Game>) => reasonsFor(id, measured(over), context);

describe('Hype vs Reality', () => {
  it('needs real demand and a sign of disappointment', () => {
    expect(why('hype', { rating: 3.8 })).toEqual(['+20K downloads a week', 'Only 3.8 stars']);
    expect(why('hype', { rating: 4.2, oneStarPct: 20 })).toEqual(['+20K downloads a week', '20% gave 1 star']);
    expect(why('hype', { rating: 3.9, oneStarPct: 19.9 })).toBeNull();
    expect(why('hype', { rating: 3, installsGained7d: 9999 })).toBeNull();
  });
  it('does not judge from a handful of ratings, or none', () => {
    expect(why('hype', { rating: 2, oneStarPct: 80, ratingCount: 99 })).toBeNull();
    expect(why('hype', { rating: null, ratingCount: 500 })).toBeNull();
  });
  it('ignores simulated, missing and old growth', () => {
    expect(why('hype', { rating: 3, growthSource: 'demo' })).toBeNull();
    expect(why('hype', { rating: 3, growthSource: 'none' })).toBeNull();
    expect(why('hype', { rating: 3, growthAsOf: '2026-12-17' })).toBeNull();
    expect(why('hype', { rating: 3, growthAsOf: '2026-12-18' })).not.toBeNull();
  });
});

it('finds unhappy demand only among big games', () => {
  expect(why('unhappy', { rating: 3.5, installs: 1e6, ratingCount: 1000 })).toEqual(['1M+ downloads, still +20K a week', 'Only 3.5 stars from 1K ratings']);
  expect(why('unhappy', { rating: 3.5, installs: 5e5 })).toBeNull();
  expect(why('unhappy', { rating: 3.5, ratingCount: 999 })).toBeNull();
  expect(why('unhappy', { rating: 3.9 })).toBeNull();
});

it('finds new games that speed up before they are in a chart', () => {
  const young = { released: '2026-11-20', acceleration: 2.4, chartRank: null, installsGained7d: 1500 };
  expect(why('rising', young)).toEqual(['2.4× the downloads of the week before', '35 days old and in no chart yet']);
  expect(why('rising', { ...young, acceleration: 1.9 })).toBeNull();
  expect(why('rising', { ...young, acceleration: null })).toBeNull();
  expect(why('rising', { ...young, chartRank: 40 })).toBeNull();
  expect(why('rising', { ...young, released: '2026-09-01' })).toBeNull();
  expect(why('rising', { ...young, installsGained7d: 999 })).toBeNull();
});

it('estimates retention against games of the same genre', () => {
  expect(why('retention', { ratingCount: 6000 })).toEqual(['Still growing 1% a week, above the 0.5% typical of its genre', '5 ratings per 1,000 downloads, in the top third of its genre']);
  expect(why('retention', { ratingCount: 6000, growthRate7d: 0.5 })).toBeNull();
  expect(why('retention', { ratingCount: 4000 })).toBeNull();
  expect(why('retention', { ratingCount: 6000, released: '2026-02-01' })).toBeNull();
  // Nothing to compare with.
  expect(why('retention', { ratingCount: 6000, genre: 'WORD' })).toBeNull();
});

it('works out what is typical of a genre, but not from too few games', () => {
  const rows = Array.from({ length: 15 }, (_, i) => ({ genre: 'CARD' as const, growthRate7d: i, ratingCount: i, exactInstalls: 1000 }));
  expect(benchmarksOf(rows)).toEqual({ CARD: { growth: 7, ratings: 10 } });
  expect(benchmarksOf(rows.slice(1))).toEqual({});
});

it('explains itself, and is applied by the filters', () => {
  const crowd = Array.from({ length: 20 }, (_, i) => measured({ appId: `com.c${i}`, growthRate7d: 0.1, ratingCount: 100 + i }));
  const good = measured({ appId: 'com.good', ratingCount: 90_000 });
  const bad = measured({ appId: 'com.bad', rating: 3 });
  const all = [...crowd, good, bad];
  const only = (over: object) => filterGames(all, { ...DEFAULT_FILTERS, ...over }, ctx).map((g) => g.appId);
  expect(only({ hype: true })).toEqual(['com.bad']);
  expect(only({ retention: true })).toContain('com.good');
  expect(only({ hype: true, retention: true })).not.toContain('com.good');
  expect(insightsOf(bad, context).map((i) => i.id)).toEqual(['hype', 'unhappy', 'retention']);
});

it('reads the share of 1-star ratings from the page, and copes with games saved before', () => {
  const raw = { appId: 'com.a', title: 'A', developer: 'D', icon: '', genreId: 'GAME_WORD', histogram: { '1': 25, '2': 0, '3': 5, '4': 10, '5': 60 } };
  expect(toGame(raw)!.oneStarPct).toBe(25);
  expect(toGame({ ...raw, histogram: undefined })!.oneStarPct).toBeNull();
  const old = game() as Partial<Game>;
  delete old.oneStarPct;
  delete old.acceleration;
  delete old.chartRank;
  expect(restoreGame(old as Game, ctx.asOf)).toMatchObject({ oneStarPct: null, acceleration: null, chartRank: null });
});

describe('the market', () => {
  const many = (genre: Game['genre'], n: number, over: (i: number) => Partial<Game>) => Array.from({ length: n }, (_, i) => measured({ appId: `com.${genre}${i}`, genre, ...over(i) }));
  const games = [
    ...many('PUZZLE', 20, () => ({ growthRate7d: 2, rating: 4.1, installsGained7d: 1000, ratingCount: 500 })),
    ...many('WORD', 15, (i) => ({ growthRate7d: 0.5, rating: 4.8, installsGained7d: i < 5 ? 10_000 : 0 })),
    ...many('CARD', 15, () => ({ growthRate7d: 0.1, rating: 4.5 })),
    ...many('CASINO', 14, () => ({ growthRate7d: 9 })),
    ...many('MUSIC', 40, () => ({ growthSource: 'demo' })),
  ];
  it('compares genres with enough measured games', () => {
    const { lines, middle, measured: n } = marketLines(games, 'genre', ctx.asOf);
    expect(n).toBe(64);
    expect(lines.map((l) => l.id)).toEqual(['PUZZLE', 'WORD', 'CARD']);
    expect(middle).toEqual({ growth: 0.5, rating: 4.5 });
    expect(lines[1]).toMatchObject({ games: 15, downloads: 50_000, topShare: 1, unhappy: 0 });
  });
  it('gives the reasons for a possible opening', () => {
    const [puzzle, ...others] = marketLines(games, 'genre', ctx.asOf).lines;
    expect(puzzle!.opening).toEqual(['Grows 2% a week, others 0.5%', 'Rated 4.1, others 4.5', 'The top 5 take only 25% of new downloads']);
    expect(others.every((l) => l.opening === null)).toBe(true);
  });
  it('does not call a hair’s breadth an opening', () => {
    const near = [...many('PUZZLE', 20, () => ({ growthRate7d: 0.6, rating: 4.4 })), ...many('WORD', 15, () => ({ growthRate7d: 0.5, rating: 4.5 })), ...many('CARD', 15, () => ({ growthRate7d: 0.1, rating: 4.6 }))];
    expect(marketLines(near, 'genre', ctx.asOf).lines.some((l) => l.opening)).toBe(false);
  });
  it('groups by style, where a game can have several', () => {
    const styled = many('CARD', 15, (i) => ({ gameplayDNA: i ? ['Roguelike', 'Deckbuilder'] : ['Roguelike'] }));
    expect(marketLines(styled, 'style', ctx.asOf).lines.map((l) => [l.id, l.games])).toEqual([['Roguelike', 15]]);
    expect(marketLines([], 'style', ctx.asOf)).toMatchObject({ lines: [], measured: 0 });
  });
});
