import { beforeEach, describe, expect, it, vi } from 'vitest';

const google = vi.hoisted(() => ({ fetchApp: vi.fn(), fetchChart: vi.fn(), fetchNewestReviews: vi.fn(), isBusy: (e: unknown) => String(e).includes('429'), isNotFound: (e: unknown) => String(e).includes('404') }));
vi.mock('../lib/gplay.ts', () => google);

import { chooseGames, mergeCharts, parseWatchlist, runCatalogJob, withRetry } from '@/lib/catalog-job';
import type { Snapshots } from '@/lib/snapshots';

const day = 86_400_000;
const start = Date.UTC(2026, 11, 1, 4);
const sleep = vi.fn(async () => {});
const installs = new Map<string, number>();
const base = { locale: { lang: 'en', country: 'us' }, watchlist: ['com.watch.me'], limit: 10, snapshots: null, previous: null, sleep };

beforeEach(() => {
  sleep.mockClear();
  installs.clear();
  google.fetchNewestReviews.mockReset().mockResolvedValue([{ score: 5, text: 'relaxing' }]);
  google.fetchChart.mockImplementation(async ({ category, collection }: { category: string; collection: string }) =>
    category === 'GAME_WORD' && collection === 'TOP_FREE' ? ['com.a.one', 'com.a.two', 'com.a.three'] : []);
  google.fetchApp.mockImplementation(async (appId: string) => ({
    appId, title: appId, developer: 'D', icon: '', genreId: 'GAME_WORD', released: 'Jan 1, 2020', minInstalls: 100_000,
    maxInstalls: installs.get(appId) ?? 100_000, ratings: 10, score: 4.4,
  }));
});

it('measures growth over several days and keeps the files in step', async () => {
  let snapshots: Snapshots | null = null;
  let last;
  for (let i = 0; i < 9; i++) {
    installs.set('com.a.two', 100_000 + i * 10_000);
    last = await runCatalogJob({ ...base, snapshots, now: () => new Date(start + i * day) });
    snapshots = last.snapshots;
    if (i === 0) expect(last.catalog.games[0]).toMatchObject({ growthSource: 'tracked', growthWindowDays: 0, installsGained7d: 0 });
  }
  const { catalog } = last!;
  expect(catalog).toMatchObject({ country: 'us', lastUpdatedAt: '2026-12-09T04:00:00.000Z' });
  expect(catalog.games.map((g) => g.appId).sort()).toEqual(['com.a.one', 'com.a.three', 'com.a.two', 'com.watch.me']);
  // 110,000 seven days ago, 180,000 now.
  expect(catalog.games.find((g) => g.appId === 'com.a.two')).toMatchObject({
    growthWindowDays: 7, installsGained7d: 70_000, installsPerDayAvg: 10_000, growthRate7d: 63.6, isBreakout: true, rankChange7d: 0, realInstalls: 180_000,
  });
  expect(snapshots!.days).toHaveLength(9);
  expect(snapshots!.days[0]!.games['com.watch.me']).toEqual([100_000, 10, 4.4, null]);
  expect(catalog.games[0]).not.toHaveProperty('installHistory');
});

it('hands back older days as well, so that no month is cut short', async () => {
  let snapshots: Snapshots | null = null;
  for (let i = 0; i < 45; i += 4) snapshots = (await runCatalogJob({ ...base, snapshots, now: () => new Date(start + i * day) })).snapshots;
  expect(snapshots!.days).toHaveLength(12);
});

describe('reading reviews', () => {
  const run = (d: number, previous: Awaited<ReturnType<typeof runCatalogJob>> | null, reviewsPerDay = 2) =>
    runCatalogJob({ ...base, reviewsPerDay, snapshots: previous?.snapshots ?? null, previous: previous?.catalog ?? null, now: () => new Date(start + d * day) });
  const readOn = (r: Awaited<ReturnType<typeof runCatalogJob>>) => r.catalog.games.map((g) => g.voice?.readOn.slice(8) ?? '-').sort();

  it('takes turns, and gets to each game once a week', async () => {
    const first = await run(0, null);
    expect(readOn(first)).toEqual(['-', '-', '01', '01']);
    const second = await run(1, first);
    expect(readOn(second)).toEqual(['01', '01', '02', '02']);
    const third = await run(2, second);
    expect(readOn(third)).toEqual(['01', '01', '02', '02']);
    expect(google.fetchNewestReviews).toHaveBeenCalledTimes(4);
    expect(readOn(await run(7, third))).toEqual(['02', '02', '08', '08']);
    expect(first.catalog.games.find((g) => g.voice)!.voice).toEqual({ readOn: '2026-12-01', reviews: 1, average: 5, topics: { relaxing: 1 } });
  });
  it('stops asking at once when Google wants a break, and still saves the day', async () => {
    google.fetchNewestReviews.mockRejectedValue(new Error('429'));
    const { catalog } = await run(0, null, 4);
    expect(catalog.games).toHaveLength(4);
    expect(google.fetchNewestReviews.mock.calls.length).toBeLessThanOrEqual(3);
  });
  it('can be turned off', async () => {
    await run(0, null, 0);
    expect(google.fetchNewestReviews).not.toHaveBeenCalled();
  });
});

it('starts over for another country', async () => {
  const { snapshots } = await runCatalogJob({ ...base, now: () => new Date(start) });
  const other = await runCatalogJob({ ...base, locale: { lang: 'en', country: 'in' }, snapshots, now: () => new Date(start + day) });
  expect(other.snapshots).toMatchObject({ country: 'in', days: [{ date: '2026-12-02' }] });
});

it('keeps yesterday’s entry of a page that fails, but gives up on a bad day', async () => {
  const ids = Array.from({ length: 10 }, (_, i) => `com.b.g${i}`);
  google.fetchChart.mockResolvedValue(ids);
  const first = await runCatalogJob({ ...base, watchlist: [], now: () => new Date(start) });
  const working = google.fetchApp.getMockImplementation()!;
  const failFor = (n: number) => google.fetchApp.mockImplementation(async (id: string) => {
    if (ids.indexOf(id) < n) throw new Error('socket hang up');
    return working(id);
  });
  failFor(1);
  const next = await runCatalogJob({ ...base, watchlist: [], snapshots: first.snapshots, previous: first.catalog, now: () => new Date(start + day) });
  expect(next.catalog.games).toHaveLength(10);
  expect(next.snapshots.days[1]!.games).not.toHaveProperty('com.b.g0');
  failFor(3);
  await expect(runCatalogJob({ ...base, watchlist: [], now: () => new Date(start) })).rejects.toThrow('3 of 10 pages');
});

it('does not measure a game without an exact counter', async () => {
  google.fetchApp.mockImplementation(async (appId: string) => ({ appId, title: 'T', developer: 'D', icon: '', genreId: 'GAME_WORD', minInstalls: 1000 }));
  const { catalog, snapshots } = await runCatalogJob({ ...base, now: () => new Date(start) });
  expect(snapshots.days[0]!.games).toEqual({});
  expect(catalog.games[0]).toMatchObject({ growthSource: 'none', realInstalls: null });
});

describe('helpers', () => {
  it('waits longer after every failure, but not for missing pages', async () => {
    const waits: number[] = [];
    const work = vi.fn().mockRejectedValue(new Error('busy'));
    await expect(withRetry(work, async (ms) => void waits.push(ms))).rejects.toThrow('busy');
    expect(work).toHaveBeenCalledTimes(5);
    for (let i = 1; i < waits.length; i++) expect(waits[i]!).toBeGreaterThan(waits[i - 1]! * 1.5);
    const gone = vi.fn().mockRejectedValue(new Error('404'));
    await expect(withRetry(gone, sleep)).rejects.toThrow('404');
    expect(gone).toHaveBeenCalledTimes(1);
  });
  it('ranks by the best chart position', () => {
    expect([...mergeCharts([['a', 'b'], null, ['c', 'a', 'd']])]).toEqual([['a', 1], ['c', 1], ['b', 2], ['d', 3]]);
  });
  it('leaves room for games that already have a history', () => {
    expect(chooseGames(['w'], ['a', 'b', 'c', 'd', 'e', 'f'], ['x', 'a'], 6)).toEqual(['w', 'a', 'b', 'c', 'x', 'd']);
    expect(chooseGames(['w', 'v'], ['a'], [], 1)).toEqual(['w', 'v']);
  });
  it('reads both forms of the watchlist', () => {
    expect(parseWatchlist('{"games":["com.a.b","com.a.b"," com.c.d ","https://x"]}')).toEqual({ ids: ['com.a.b', 'com.c.d'], invalid: ['https://x'] });
    expect(parseWatchlist('["com.a.b"]').ids).toEqual(['com.a.b']);
    expect(() => parseWatchlist('{}')).toThrow('games');
  });
});
