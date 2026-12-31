import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { withDemoGrowth } from '@/lib/demo';
import { DEFAULT_FILTERS } from '@/lib/filters';
import { completeGame } from '@/lib/growth';
import { Library, PRIORITY } from '@/lib/library/library';
import { nextCheck } from '@/lib/library/watch';
import type { Reading } from '@/lib/snapshots';
import type { Game } from '@/lib/types';
import { game } from './helpers';

const DAY = 86_400_000;
const START = Date.parse('2026-12-01T12:00:00Z');
const at = (days: number) => START + days * DAY;
const iso = (days: number) => new Date(at(days)).toISOString();
/** A store page as it is read on a given day. */
const read = (appId: string, installs: number, days: number, over: Partial<Game> = {}) =>
  completeGame(game({ appId, released: '2026-11-25', ...over }), installs, iso(days));

let library: Library;
const save = (appId: string, installs: number, days: number, over?: Partial<Game>) =>
  library.savePages([{ appId, game: read(appId, installs, days, over), links: [] }], at(days));
beforeEach(() => {
  library = new Library(':memory:');
});

describe('readings', () => {
  it('measures growth from pages read a week apart', () => {
    save('com.a', 1000, 0);
    expect(library.getGame('com.a')).toMatchObject({ growthSource: 'none', installsGained7d: 0, realInstalls: 1000 });
    save('com.a', 8000, 7);
    expect(library.getGame('com.a')).toMatchObject({ growthSource: 'tracked', growthWindowDays: 7, installsGained7d: 7000, growthAsOf: '2026-12-08' });
    expect(library.history('com.a').map((p) => [p.date, p.installs])).toEqual([['2026-12-01', 1000], ['2026-12-08', 8000]]);
  });

  it('goes back to "not known" after a long break instead of guessing', () => {
    save('com.a', 1000, 0);
    save('com.a', 8000, 7);
    save('com.a', 90_000, 40);
    expect(library.getGame('com.a')).toMatchObject({ growthSource: 'none', installsGained7d: 0, isBreakout: false });
  });

  it('keeps one reading per day', () => {
    save('com.a', 1000, 0);
    save('com.a', 1200, 0.1);
    expect(library.history('com.a')).toEqual([{ date: '2026-12-01', installs: 1200, ratings: 5000, rating: 4.5, rank: null }]);
  });

  it('forgets readings after a year', () => {
    save('com.a', 1, 0);
    save('com.a', 2, 300);
    library.pruneReadings(at(400));
    expect(library.history('com.a')).toHaveLength(1);
  });
});

describe('the daily file', () => {
  const days = (...entries: [number, Record<string, Reading>][]) => entries.map(([d, games]) => ({ date: iso(d).slice(0, 10), games }));
  const file = (d: number, games: Game[], country = 'us') => ({ lastUpdatedAt: iso(d), country, games });

  it('replaces simulated growth with measured growth', () => {
    library.addGames([withDemoGrowth(game({ appId: 'com.seed' }), iso(0))], at(0));
    expect(library.getGame('com.seed')!.growthSource).toBe('demo');
    library.mergeDaily(file(4, [read('com.seed', 5000, 4)]), days([0, { 'com.seed': [1000, 9, 4, 12] }], [4, { 'com.seed': [5000, 10, 4.1, 2] }]));
    expect(library.getGame('com.seed')).toMatchObject({ growthSource: 'tracked', demoInstalls: false, installsGained7d: 7000, rankChange7d: 10 });
  });

  it('keeps the chart rank when this computer reads the same game', () => {
    library.mergeDaily(file(7, [read('com.a', 5000, 7)]), days([0, { 'com.a': [1000, 9, 4, 12] }], [7, { 'com.a': [5000, 10, 4.1, 2] }]));
    save('com.a', 5100, 7.2);
    save('com.a', 6000, 8);
    expect(library.history('com.a')).toHaveLength(3);
    expect(library.history('com.a').map((p) => p.rank)).toEqual([12, 2, 2]);
    expect(library.history('com.a')[1]!.installs).toBe(5100);
  });

  it('never replaces newer facts, and changes nothing the second time or when it is older', () => {
    save('com.a', 9000, 5, { title: 'Newer' });
    const daily = file(3, [read('com.a', 5000, 3, { title: 'Older' }), read('com.b', 10, 3)]);
    const history = days([3, { 'com.a': [5000, 10, 4.1, 2], 'com.b': [10, 0, null, null] }]);
    library.mergeDaily(daily, history);
    expect(library.getGame('com.a')!.title).toBe('Newer');
    expect(library.size()).toBe(2);
    const before = JSON.stringify(library.getGame('com.a'));
    library.mergeDaily(daily, history);
    library.mergeDaily(file(1, [read('com.c', 1, 1)]), days([1, { 'com.c': [1, 0, null, null] }]));
    expect(JSON.stringify(library.getGame('com.a'))).toBe(before);
    expect(library.size()).toBe(2);
  });
});

it('keeps what reviews said when a page is read again', () => {
  const voice = { readOn: '2026-12-01', reviews: 150, average: 3, topics: { ads: 9 } };
  library.mergeDaily({ lastUpdatedAt: iso(0), country: 'us', games: [{ ...read('com.a', 10, 0), voice }] }, []);
  save('com.a', 20, 1);
  expect(library.getGame('com.a')).toMatchObject({ realInstalls: 20, voice });
});

describe('watching new games', () => {
  const check = (installs: number[], days: number[], over: Partial<Game> = {}) => {
    const last = days.at(-1)!;
    return nextCheck({
      game: read('com.a', installs.at(-1)!, last, over),
      history: installs.map((n, i) => ({ date: iso(days[i]!).slice(0, 10), installs: n, ratings: 0, rating: null, rank: null })),
      foundAt: at(0), now: at(last),
    });
  };
  it('looks again after 7, 14 and 30 days, then every week', () => {
    expect(check([5], [0])).toEqual({ dueAt: at(7), speed: 0 });
    expect(check([5, 9], [0, 7])!.dueAt).toBe(at(14));
    expect(check([5, 9, 12], [0, 7, 14])!.dueAt).toBe(at(30));
    expect(check([5, 9, 150], [0, 14, 30])!.dueAt).toBe(at(37));
  });
  it('looks every day at a game that takes off', () => {
    expect(check([100, 1500], [0, 7])).toEqual({ dueAt: at(8), speed: 200 });
    // Already popular when it was found, six days after its release.
    expect(check([60_000], [0])).toMatchObject({ dueAt: at(1) });
  });
  it('stops watching games that never took off, and those that are not new any more', () => {
    expect(check([5, 60], [0, 30])).toBeNull();
    expect(check([5, 9000], [0, 7], { released: '2026-01-01' })).toBeNull();
    expect(check([5], [0], { released: null })).toBeNull();
  });
  it('lists what is due, fastest first', () => {
    save('com.slow', 5, 0);
    save('com.fast', 60_000, 0);
    save('com.faster', 900_000, 0);
    save('com.old', 900_000, 0, { released: '2020-01-01' });
    expect(library.dueWatched(at(0.5), 10)).toEqual([]);
    expect(library.dueWatched(at(1), 10)).toEqual(['com.faster', 'com.fast']);
    expect(library.dueWatched(at(7), 10)).toEqual(['com.faster', 'com.fast', 'com.slow']);
    library.savePages([{ appId: 'com.fast', game: null, links: [] }], at(1));
    expect(library.dueWatched(at(7), 10)).toEqual(['com.faster', 'com.slow']);
  });
});

it('remembers which ids it has seen', () => {
  expect(library.markSeen(['com.a', 'com.b', 'com.a'])).toEqual(['com.a', 'com.b']);
  expect(library.markSeen(['com.b', 'com.c'])).toEqual(['com.c']);
});

it('upgrades a library from before readings existed, keeping everything', () => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'playquest-')), 'old.db');
  const old = new Library(file);
  const now = Date.parse('2026-12-20');
  old.savePages([
    { appId: 'com.new', game: completeGame(game({ appId: 'com.new', released: '2026-12-10' }), 700, '2026-12-20'), links: ['com.linked'] },
    { appId: 'com.old', game: completeGame(game({ appId: 'com.old' }), 5e6, '2026-12-20'), links: [] },
  ], now);
  old.addGames([withDemoGrowth(game({ appId: 'com.seed' }), '2026-12-20')], now);
  old.setMeta('note', 1);
  old.db.exec('DROP TABLE readings; DROP TABLE watch; DROP TABLE seen; DROP INDEX games_measured; ALTER TABLE games DROP COLUMN measuredOn');
  old.close();

  const upgraded = new Library(file);
  expect(upgraded.size()).toBe(3);
  expect(upgraded.nextInQueue(9)).toEqual([{ appId: 'com.linked', priority: expect.closeTo(PRIORITY.linked, 1) }]);
  expect(upgraded.getMeta('note')).toBe(1);
  // What was already known becomes the first reading, but simulated counters do not.
  expect(upgraded.history('com.old').map((p) => p.installs)).toEqual([5e6]);
  expect(upgraded.history('com.seed')).toEqual([]);
  expect(upgraded.dueWatched(now + DAY, 9)).toEqual(['com.new']);
  upgraded.close();
  new Library(file).close();
});

it('upgrades a library from before games were judged', () => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'playquest-')), 'old.db');
  const old = new Library(file);
  old.savePages([{ appId: 'com.a', game: completeGame(game({ appId: 'com.a', tags: ['Roguelike'] }), 700, '2026-12-20'), links: [] }], at(0));
  old.setMeta('daily', '2026-12-30');
  for (const column of ['oneStarPct', 'exactInstalls', 'acceleration', 'chartRank', 'dna', 'recentRating', 'loyal', 'quitting']) old.db.exec(`ALTER TABLE games DROP COLUMN ${column}`);
  old.close();

  const upgraded = new Library(file);
  const { items } = upgraded.query({ filters: { ...DEFAULT_FILTERS, style: 'Roguelike' }, sort: 'relevance', view: 'grid' }, [], 0, true);
  expect(items.map((g) => g.appId)).toEqual(['com.a']);
  // The daily file is taken over once more, which fills in what only it knows.
  expect(upgraded.getMeta('daily')).toBeNull();
  upgraded.close();
});
