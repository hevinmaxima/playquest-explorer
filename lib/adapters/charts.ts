import { SEED_IDS } from '@/data/seed-ids';
import { CONCURRENCY, discoverIds } from '../discover';
import { sortGames, filterGames } from '../filters';
import { fetchApp } from '../gplay';
import { toGame } from '../normalize';
import { mapPool } from '../pool';
import { marketLines } from '../market';
import { queryGames } from '../query';
import { radarOf } from '../radar';
import { shared } from '../server/store';
import { relatedGames } from '../similar';
import type { Game } from '../types';
import { localeOf, readGoogle, searchGoogle } from './google';
import { inspectGame } from './inspect';
import type { GameDataAdapter } from './types';

/**
 * DATA_MODE=charts: no database, just the current top charts read straight from Google Play and kept
 * in memory. Useful for development and as an example of a second adapter.
 */
const country = process.env.PLAY_COUNTRY || 'us';
const chartSize = Math.min(Math.max(Number(process.env.PLAY_CHART_SIZE) || 30, 1), 200);
const MAX_AGE = 6 * 3_600_000;
const FIRST_BATCH = 100;

interface Load {
  games: Map<string, Game>;
  startedAt: number;
  finished: boolean;
  /** Settles once there is something to show, or rejects when nothing could be read. */
  ready: Promise<void>;
}
const state = shared('charts', () => ({ load: null as Load | null }));

function startLoad(): Load {
  const first = Promise.withResolvers<void>();
  const load: Load = { games: new Map(), startedAt: Date.now(), finished: false, ready: first.promise };
  const read = async (id: string) => {
    const game = toGame(await fetchApp(id, localeOf(country)));
    if (game) load.games.set(id, game);
    if (load.games.size >= FIRST_BATCH) first.resolve();
  };
  const run = async () => {
    // The well-known games do not have to wait for the charts.
    const [chartIds] = await Promise.all([
      discoverIds(localeOf(country), chartSize, false, CONCURRENCY / 2),
      mapPool(SEED_IDS, CONCURRENCY / 2, read),
    ]);
    await mapPool(chartIds.filter((id) => !load.games.has(id)), CONCURRENCY, read);
    if (load.games.size === 0) throw new Error('Google Play returned no games');
    load.finished = true;
    first.resolve();
  };
  run().catch((error) => {
    if (state.load === load) state.load = null;
    first.reject(error);
  });
  // Nobody may be waiting any more when this fails; that must not crash the server.
  first.promise.catch(() => {});
  return load;
}

async function current(): Promise<Load> {
  if (!state.load || (state.load.finished && Date.now() - state.load.startedAt > MAX_AGE)) state.load = startLoad();
  const { load } = state;
  await load.ready;
  return load;
}

const contextOf = (load: Load, saved: string[]) => ({
  asOf: new Date(load.startedAt).toISOString(),
  saved: new Set(saved),
});

export const chartsAdapter: GameDataAdapter = {
  mode: 'charts',
  async query(explorer, saved, offset) {
    const load = await current();
    return queryGames([...load.games.values()], explorer, contextOf(load, saved), offset, {
      complete: load.finished,
      searchesStore: true,
    });
  },
  async all({ filters, sort }, saved) {
    const load = await current();
    const context = contextOf(load, saved);
    return sortGames(filterGames([...load.games.values()], filters, context), sort, filters.q, context.asOf);
  },
  async search(query) {
    const { games } = await current();
    const before = games.size;
    for (const game of await searchGoogle(country, query)) if (!games.has(game.appId)) games.set(game.appId, game);
    return games.size - before;
  },
  getGame: (appId) => readGoogle(country, appId),
  async getRelated(appId) {
    const { games } = await current();
    const game = games.get(appId) ?? (await readGoogle(country, appId));
    if (!game) return { gameplay: [], ecosystem: [], fairer: [], studio: [] };
    const all = [...games.values()];
    return relatedGames(game, all.filter((g) => g.genre === game.genre), all.filter((g) => g.developer === game.developer));
  },
  async inspect(appId) {
    const { games } = await current();
    return inspectGame(country, appId, { game: games.get(appId) ?? null, detail: async () => null, find: (id) => games.get(id) ?? null });
  },
  async radar(query) {
    const load = await current();
    return radarOf(load.games.values(), query, new Date(load.startedAt).toISOString());
  },
  async market(by) {
    const asOf = new Date((await current()).startedAt).toISOString();
    // Without a history there is no growth to compare.
    return { ...marketLines([], by, asOf), asOf, since: null, newGames: {} };
  },
  async status() {
    const load = await current();
    return { kind: 'charts', updatedAt: new Date(load.startedAt).toISOString(), games: load.games.size, country };
  },
};
