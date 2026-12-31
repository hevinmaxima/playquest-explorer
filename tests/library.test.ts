import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { withDemoGrowth } from '@/lib/demo';
import { DEFAULT_FILTERS, GAINS, INSTALL_STEPS, PRICE_TYPES, RATING_TIERS, RELEASED, SIZE_TIERS, SORTS, SURGES, TOGGLES, UPDATED, isHiddenGem, popularityOf, weightedRating, type Filters, type SortId, type ToggleKey } from '@/lib/filters';
import { STYLES } from '@/lib/dna';
import { completeGame, isViralRelease } from '@/lib/growth';
import { INSIGHT_IDS } from '@/lib/insights';
import { Library } from '@/lib/library/library';
import { PAGE_SIZE, queryGames } from '@/lib/query';
import { CONTENT_RATINGS, GENRES, MONETIZATION_TIERS, type Game } from '@/lib/types';
import type { ExplorerState } from '@/lib/url-state';
import { game } from './helpers';

const NOW = Date.parse('2026-12-25T05:30:00Z');
const source = { complete: true, searchesStore: true };

/** Small repeatable random generator, so a failure can be reproduced. */
function random(seed: number) {
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)]!;
  return { next, pick, chance: (p: number) => next() < p, some: <T,>(list: readonly T[], p: number) => list.filter(() => next() < p) };
}

function randomGames(count: number): Game[] {
  const r = random(7);
  const date = (days: number) => new Date(NOW - Math.floor(r.next() * days) * 86_400_000).toISOString().slice(0, 10);
  return Array.from({ length: count }, (_, i) =>
    game({
      appId: `com.t.g${i}`,
      title: `${r.pick(['Pokémon', 'Zombie', 'Chess', '100% Puzzle', 'It_s', 'Farm'])} ${r.pick(['GO', 'Quest', 'Saga', 'zombie'])} ${i}`,
      developer: r.pick(['Dev', 'Zombie Labs', "O'Neil & Co", 'Ünal']),
      genre: r.pick(GENRES).id,
      tags: r.some(['Offline', 'Roguelike', 'Farming', 'Tycoon'], 0.3),
      oneStarPct: r.pick([null, 3, 19.9, 20, 60]), acceleration: r.pick([null, 0.5, 1.9, 2, 7]), chartRank: r.pick([null, null, 12]),
      voice: r.pick([null, null, { readOn: '2026-12-24', reviews: r.pick([49, 150]), average: r.pick([1.5, 3, 4.5]), topics: { loyal: r.pick([0, 3, 4, 9]), quitting: r.pick([0, 2, 5]) } }]),
      realInstalls: r.pick([1000, 200_000, 5_000_000]),
      rating: r.chance(0.1) ? null : Math.round((1 + r.next() * 4) * 10) / 10,
      ratingCount: r.pick([0, 5, 999, 1000, 9999, 10_000, 100_000, 1_000_000, 7_654_321]),
      installs: r.pick([0, 500, 1000, 5000, ...INSTALL_STEPS]),
      price: r.pick([0, 0, 0, 0.99, 4.99, 5, 19.99]),
      originalPrice: r.chance(0.2) ? 20 : null,
      hasAds: r.chance(0.5), hasIap: r.chance(0.5), playPass: r.chance(0.3), offline: r.chance(0.5),
      multiplayer: r.chance(0.4), controller: r.chance(0.3), editorsChoice: r.chance(0.3),
      released: r.chance(0.1) ? null : date(r.pick([40, 400, 2000])),
      updated: r.chance(0.1) ? null : date(r.pick([40, 400])),
      sizeMb: r.chance(0.3) ? null : r.pick([20, 99, 100, 149, 150, 500, 999, 1000, 3000]),
      contentRating: r.pick([...CONTENT_RATINGS, 'Unrated']),
      iapRange: r.pick([null, '$0.99 – $4.99', '$0.99 – $99.99']),
      growthSource: r.pick(['tracked', 'tracked', 'tracked', 'demo']), growthAsOf: r.pick(['2026-12-25', '2026-12-18', '2026-12-17']), installsGained7d: r.pick([0, 9999, 10_000, 25_000, 60_000, 2e6]), growthRate7d: r.pick([0, 9.9, 10, 25, 60, 150]),
      rankChange7d: r.pick([null, -12, 0, 40]), launchVelocity: r.pick([null, 10, 4999, 5000, 80_000]),
    }),
  );
}

function randomState(r: ReturnType<typeof random>): ExplorerState {
  const f: Filters = { ...DEFAULT_FILTERS };
  if (r.chance(0.25)) f.q = r.pick(['zombie', 'pokemon go', '100%', 'it_s', "o'neil", 'UNAL', 'farm', 'nothing', 'quest zombie']);
  if (r.chance(0.1)) f.developer = r.pick(['Dev', "O'Neil & Co"]);
  if (r.chance(0.3)) f.genres = r.some(GENRES, 0.4).map((g) => g.id);
  if (r.chance(0.3)) f.ratingMin = r.pick([1.1, 3, 4.5]);
  if (r.chance(0.1)) f.ratingMax = r.pick([4.5, 4.9]);
  if (r.chance(0.2)) f.ratingTiers = r.some(RATING_TIERS, 0.5).map((t) => t.id);
  if (r.chance(0.2)) f.installsMin = r.pick(INSTALL_STEPS);
  if (r.chance(0.2)) f.installsMax = r.pick(INSTALL_STEPS);
  if (r.chance(0.3)) f.priceType = r.pick(PRICE_TYPES).id;
  if (f.priceType === 'paid' && r.chance(0.5)) f.maxPrice = 4.99;
  for (const key of Object.keys(TOGGLES) as ToggleKey[]) if (r.chance(0.08)) f[key] = true;
  if (r.chance(0.1)) f.style = r.pick(STYLES.filter((s) => ['Roguelike', 'Offline', 'Management', 'Horror'].includes(s)));
  if (r.chance(0.3)) f.released = r.pick(RELEASED).id;
  if (r.chance(0.3)) f.updated = r.pick(UPDATED).id;
  if (r.chance(0.15)) f.sizes = r.some(SIZE_TIERS, 0.5).map((t) => t.id);
  if (r.chance(0.1)) f.maxSize = 150;
  if (r.chance(0.15)) f.contentRatings = r.some(CONTENT_RATINGS, 0.5);
  if (r.chance(0.15)) f.gain = r.pick(GAINS).id;
  if (r.chance(0.15)) f.surge = r.pick(SURGES).id;
  if (r.chance(0.15)) f.tiers = r.some(MONETIZATION_TIERS, 0.5);
  return { filters: f, sort: r.pick(SORTS).id, view: 'grid' };
}

describe('library queries', () => {
  const games = randomGames(800);
  const library = new Library(':memory:');
  library.addGames(games);
  library.setMeta('asOf', new Date(NOW).toISOString());
  const saved = games.filter((_, i) => i % 9 === 0).map((g) => g.appId);
  const context = { asOf: new Date(NOW).toISOString(), saved: new Set(saved) };

  it('matches the in-memory engine for 1,500 random filter combinations', () => {
    const r = random(42);
    let withResults = 0;
    for (let i = 0; i < 1500; i++) {
      const state = randomState(r);
      const expected = queryGames(games, state, context, 0, source);
      const actual = library.query(state, saved, 0, true);
      const label = JSON.stringify(state);
      expect({ ...actual.summary, estimate: null }, label).toEqual(expected.summary);
      if (expected.summary!.total) withResults++;
      // Exact ties may be listed in either order; the values being sorted on must agree.
      const sortedOn: Record<SortId, (g: Game) => unknown> = {
        relevance: (g) => popularityOf(g).toFixed(9),
        rating: (g) => weightedRating(g).toFixed(9),
        installs: (g) => g.installs,
        ratings: (g) => g.ratingCount,
        gems: (g) => [isHiddenGem(g), weightedRating(g).toFixed(9)],
        newest: (g) => g.released,
        updated: (g) => g.updated,
        price: (g) => g.price,
        growing: (g) => g.installsGained7d,
        surge: (g) => g.growthRate7d,
        viral: (g) => [isViralRelease(g, context.asOf), g.launchVelocity],
        climbers: (g) => g.rankChange7d,
        tier: (g) => g.monetizationTier,
      };
      const keys = (list: Game[]) => list.map((g) => [sortedOn[state.sort](g), g.ratingCount]);
      expect(keys(actual.items), label).toEqual(keys(expected.items));
    }
    expect(withResults).toBeGreaterThan(500);
  }, 30_000);

  it('has games for each of the judging filters, so that the comparison means something', () => {
    for (const id of INSIGHT_IDS) {
      const { total, measured } = library.query({ filters: { ...DEFAULT_FILTERS, [id]: true }, sort: 'relevance', view: 'grid' }, [], 0, true).summary!;
      expect(total, id).toBeGreaterThan(0);
      expect(total, id).toBeLessThan(measured);
    }
  });

  it('pages through every result exactly once', () => {
    const state: ExplorerState = { filters: DEFAULT_FILTERS, sort: 'installs', view: 'grid' };
    const ids: string[] = [];
    for (let offset = 0; offset < games.length; offset += PAGE_SIZE) ids.push(...library.query(state, [], offset, true).items.map((g) => g.appId));
    expect(new Set(ids).size).toBe(games.length);
    expect([...library.export(state, [])]).toHaveLength(games.length);
  });

  it('is not confused by quotes or SQL in a search', () => {
    const state: ExplorerState = { filters: { ...DEFAULT_FILTERS, q: `'; DROP TABLE games; --`, developer: `x' OR '1'='1` }, sort: 'relevance', view: 'grid' };
    expect(library.query(state, [], 0, true).summary!.total).toBe(0);
    expect(library.size()).toBe(games.length);
  });
});

describe('library writing', () => {
  let library: Library;
  beforeEach(() => void (library = new Library(':memory:')));

  it('queues linked apps once, and never ones it already read', () => {
    library.enqueue([{ appId: 'com.a', priority: 1 }]);
    library.savePages([
      { appId: 'com.a', game: game({ appId: 'com.a' }), links: ['com.b', 'com.c'] },
      { appId: 'com.b', game: null, links: [] },
      { appId: 'com.d', game: game({ appId: 'com.d' }), links: ['com.a', 'com.b', 'com.c'] },
    ]);
    expect(library.nextInQueue(10).map((q) => q.appId)).toEqual(['com.c']);
    expect(library.size()).toBe(2);
  });

  it('estimates the store from the sample only once the sample is complete', () => {
    library.setMeta('sample', { files: 10, of: 1000 });
    const ids = Array.from({ length: 40 }, (_, i) => `com.s${i}`);
    library.enqueue(ids.map((appId) => ({ appId, priority: 2 })), true);
    const read = (list: string[]) => library.savePages(list.map((appId) => ({ appId, game: game({ appId, installs: 1e5 }), links: [] })));
    const state: ExplorerState = { filters: { ...DEFAULT_FILTERS, installsMin: 1e4 }, sort: 'relevance', view: 'grid' };
    read(ids.slice(0, 30));
    expect(library.query(state, [], 0, true).summary!.estimate).toBeNull();
    read(ids.slice(30));
    expect(library.query(state, [], 0, true).summary!.estimate).toBe(4000);
  });

  it('keeps demo growth when a page is read again, but never invents it', () => {
    library.addGames([game({ appId: 'com.new' }), withDemoGrowth(game({ appId: 'com.seed' }), '2026-12-01')]);
    library.savePages(['com.new', 'com.seed'].map((appId) => ({ appId, game: completeGame(game({ appId }), 1_234_567, '2026-12-25'), links: [] })), NOW);
    expect(library.getGame('com.new')).toMatchObject({ growthSource: 'none', realInstalls: 1_234_567 });
    expect(library.getGame('com.seed')).toMatchObject({ growthSource: 'demo', realInstalls: 1_234_567, growthAsOf: '2026-12-25' });
  });

  it('upgrades a library made by an older version without losing anything', () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), 'playquest-')), 'old.db');
    const old = new Library(file);
    const plain = (g: Game) => JSON.stringify(Object.fromEntries(Object.entries(g).filter(([k]) => !['growthSource', 'monetizationTier', 'gameplayDNA', 'installsGained7d'].includes(k))));
    const games = [game({ appId: 'com.a', hasAds: true, hasIap: true, iapRange: '$99.99' }), game({ appId: 'com.b', price: 3 }), game({ appId: 'com.c', hasAds: true })];
    old.addGames(games);
    old.db.exec('DROP INDEX games_growing; DROP INDEX games_tier;');
    for (const c of ['installsGained7d', 'growthRate7d', 'rankChange7d', 'launchVelocity', 'tier']) old.db.exec(`ALTER TABLE games DROP COLUMN ${c}`);
    for (const g of games) old.db.prepare('UPDATE cards SET json = ? WHERE appId = ?').run(plain(g), g.appId);
    old.close();

    const upgraded = new Library(file);
    expect(upgraded.size()).toBe(3);
    const find = (filters: Partial<Filters>) => upgraded.query({ filters: { ...DEFAULT_FILTERS, ...filters }, sort: 'relevance', view: 'grid' }, [], 0, true).items.map((g) => g.appId);
    expect(find({ tiers: ['Heavy Live-Ops / High IAP Ceiling'] })).toEqual(['com.a']);
    expect(find({ tiers: ['Premium One-Time'] })).toEqual(['com.b']);
    expect(find({ tiers: ['Ad-Supported Free'] })).toEqual(['com.c']);
    upgraded.addDemoGrowth(['com.a', 'com.missing'], '2026-12-25');
    expect(upgraded.getGame('com.a')!.growthSource).toBe('demo');
    expect(upgraded.getGame('com.b')).toMatchObject({ growthSource: 'none', installsGained7d: 0, monetizationTier: 'Premium One-Time' });
    upgraded.close();
    new Library(file).close();
  });

  it('removes games that left the store, and updates changed ones', () => {
    library.addGames([game({ appId: 'com.x', title: 'Old' }), game({ appId: 'com.y' })]);
    library.savePages([{ appId: 'com.x', game: game({ appId: 'com.x', title: 'New' }), links: [] }, { appId: 'com.y', game: null, links: [] }]);
    expect(library.getGame('com.x')!.title).toBe('New');
    expect(library.getGame('com.y')).toBeNull();
    expect(library.size()).toBe(1);
  });
});
