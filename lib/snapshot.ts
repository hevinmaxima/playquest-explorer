import { SEED_IDS } from '../data/seed-ids.ts';
import { CONCURRENCY, discoverIds } from './discover.ts';
import { fetchApp, fetchExtras, isNotFound, type PlayLocale } from './gplay.ts';
import { toGame, toGameDetail } from './normalize.ts';
import { mapPool } from './pool.ts';
import type { Game, GameDetail } from './types.ts';

export interface Snapshot {
  asOf: string;
  country: string;
  games: Game[];
  /** Only for the hand-picked seed games. Others are fetched when opened. */
  details: Record<string, GameDetail>;
}

const CHART_SIZE = 200;
/** Keeps the library from growing forever as games enter and leave the charts. */
const MAX_GAMES = 8000;

/**
 * Builds the library: the seed games, everything in the current charts, and the games already known.
 * Games that are not sold in the chosen country are left out, but if more than 10% fail for any
 * other reason it throws, so a flaky connection cannot replace good data.
 */
export async function buildSnapshot(
  locale: PlayLocale,
  known: string[] = [],
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<Snapshot> {
  const seeds = new Set(SEED_IDS);
  const ids = [...new Set([...SEED_IDS, ...(await discoverIds(locale, CHART_SIZE, true)), ...known])].slice(0, MAX_GAMES);
  const details: Record<string, GameDetail> = {};
  let failures = 0;

  const results = await mapPool(
    ids,
    CONCURRENCY,
    async (appId) => {
      signal?.throwIfAborted();
      try {
        const app = await fetchApp(appId, locale);
        if (seeds.has(appId)) {
          const detail = toGameDetail(app, ...(await fetchExtras(appId, locale)));
          if (detail) details[appId] = detail;
        }
        return toGame(app);
      } catch (error) {
        if (!isNotFound(error)) failures++;
        throw error;
      }
    },
    onProgress,
  );

  signal?.throwIfAborted();
  const games = results.filter((g): g is Game => g !== null);
  if (games.length === 0 || failures > ids.length * 0.1)
    throw new Error(`${failures} of ${ids.length} games could not be fetched`);
  return { asOf: new Date().toISOString(), country: locale.country, games, details };
}
