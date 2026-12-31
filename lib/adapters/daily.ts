import { demoHistory } from '../demo';
import { filterGames, sortGames } from '../filters';
import { joinGrowth, restoreGame } from '../growth';
import { benchmarkRows, benchmarksOf, withInsights } from '../insights';
import { marketLines } from '../market';
import { queryGames } from '../query';
import { radarOf } from '../radar';
import { seedGames, type SeedFile } from '../seed';
import { bundledDetail, readBundled, shared } from '../server/store';
import { relatedGames } from '../similar';
import { HISTORY_MONTHS, historyOf, type CatalogFile } from '../snapshots';
import type { Game, GameDetail, HistoryPoint } from '../types';
import { readFresh, readHistory } from './files';
import { readGoogle } from './google';
import { inspectGame } from './inspect';
import type { GameDataAdapter } from './types';

/**
 * DATA_MODE=live: the catalog that the daily job writes to public/data/games.json, with growth
 * measured from its snapshots. Until that file exists, the bundled games stand in for it.
 */
interface Catalog {
  kind: 'daily' | 'seed';
  asOf: string;
  country: string;
  games: Map<string, Game>;
}

const byId = (games: Game[]) => new Map(games.map((g) => [g.appId, g]));

function parseCatalog(text: string): Catalog {
  const file = JSON.parse(text) as Partial<CatalogFile>;
  if (!Array.isArray(file.games) || file.games.length === 0 || !file.lastUpdatedAt || !file.country)
    throw new Error('The catalog is empty or incomplete');
  const asOf = file.lastUpdatedAt;
  return { kind: 'daily', asOf, country: file.country, games: byId(file.games.map((g) => restoreGame(g, asOf))) };
}

const seed = shared('seed-catalog', () => ({ value: null as Promise<Catalog> | null }));
async function readSeed(): Promise<Catalog> {
  const file = (await readBundled('catalog.json')) as SeedFile;
  return { kind: 'seed', asOf: file.asOf, country: 'us', games: byId(seedGames(file)) };
}

const current = async () =>
  (await readFresh(['public', 'data', 'games.json'], parseCatalog)) ??
  (seed.value ??= readSeed().catch((error) => {
    seed.value = null;
    throw error;
  }));

async function historyFor(catalog: Catalog, game: Game): Promise<HistoryPoint[]> {
  if (game.growthSource === 'demo') return demoHistory(game, game.growthAsOf ?? catalog.asOf);
  const snapshots = await readHistory(catalog.country, HISTORY_MONTHS);
  return snapshots ? historyOf(snapshots, game.appId) : [];
}

export const dailyAdapter: GameDataAdapter = {
  mode: 'live',

  async query(state, saved, offset) {
    const { games, asOf } = await current();
    return queryGames([...games.values()], state, { asOf, saved: new Set(saved) }, offset, { complete: true, searchesStore: false });
  },

  async all({ filters, sort }, saved) {
    const { games, asOf } = await current();
    const all = [...games.values()];
    const benchmarks = benchmarksOf(benchmarkRows(all, asOf));
    return sortGames(filterGames(all, filters, { asOf, saved: new Set(saved), benchmarks }), sort, filters.q, asOf).map((g) =>
      withInsights(g, { asOf, benchmarks }),
    );
  },

  // The catalog is fixed until the next daily run.
  search: async () => 0,

  async getGame(appId): Promise<GameDetail | null> {
    const catalog = await current();
    const found = catalog.games.get(appId);
    const benchmarks = benchmarksOf(benchmarkRows(catalog.games.values(), catalog.asOf));
    const known = found && withInsights(found, { asOf: catalog.asOf, benchmarks });
    const history = known && (await historyFor(catalog, known));
    try {
      const detail = await readGoogle(catalog.country, appId);
      return detail && known ? { ...joinGrowth(detail, known), insights: known.insights, voice: known.voice, installHistory: history } : detail;
    } catch (error) {
      const bundled = known && (await bundledDetail(appId));
      if (bundled) return { ...bundled, ...known, installHistory: history };
      throw error;
    }
  },

  async getRelated(appId) {
    const { games, country } = await current();
    const game = games.get(appId) ?? (await readGoogle(country, appId).catch(() => null));
    if (!game) return { gameplay: [], ecosystem: [], fairer: [], studio: [] };
    const all = [...games.values()];
    return relatedGames(game, all.filter((g) => g.genre === game.genre), all.filter((g) => g.developer === game.developer));
  },

  async inspect(appId) {
    const { games, country } = await current();
    return inspectGame(country, appId, {
      game: games.get(appId) ?? null,
      detail: () => bundledDetail(appId),
      find: (id) => games.get(id) ?? null,
    });
  },

  async radar(query) {
    const { games, asOf } = await current();
    return radarOf(games.values(), query, asOf);
  },

  async market(by) {
    const { games, asOf, country } = await current();
    const history = await readHistory(country, HISTORY_MONTHS);
    return { ...marketLines(games.values(), by, asOf), asOf, since: history?.days[0]?.date ?? null, newGames: {} };
  },

  async status() {
    const { kind, asOf, country, games } = await current();
    return { kind, updatedAt: kind === 'seed' ? null : asOf, games: games.size, country };
  },
};
