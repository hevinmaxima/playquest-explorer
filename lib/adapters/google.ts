import { cached } from '../cache';
import { fetchApp, fetchExtras, fetchSearch, isNotFound, type PlayLocale } from '../gplay';
import { toGame, toGameDetail, type RawApp } from '../normalize';
import { mapPool } from '../pool';
import { shared } from '../server/store';
import type { Game } from '../types';

/** Single look-ups on Google Play, made only when the user opens or searches for something. */
const HOUR = 3_600_000;
export const localeOf = (country: string): PlayLocale => ({ lang: process.env.PLAY_LANG || 'en', country });

async function loadGame(country: string, appId: string) {
  const locale = localeOf(country);
  let app: RawApp;
  try {
    app = await fetchApp(appId, locale);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
  return toGameDetail(app, ...(await fetchExtras(appId, locale)));
}

export async function fetchGames(ids: string[], country: string, parallel = 8): Promise<Game[]> {
  const games = await mapPool([...new Set(ids)], parallel, async (id) => toGame(await fetchApp(id, localeOf(country))));
  return games.filter((g): g is Game => g !== null);
}

/** Keys are JSON tuples, because results differ per country. */
const parts = (key: string) => JSON.parse(key) as [string, string];
const caches = shared('google-caches', () => ({
  search: cached(HOUR, 200, async (key) => {
    const [country, query] = parts(key);
    return fetchGames(await fetchSearch(query, 30, localeOf(country)), country);
  }),
  game: cached(HOUR, 300, (key) => loadGame(...parts(key))),
}));

export const searchGoogle = (country: string, query: string) =>
  caches.search(JSON.stringify([country, query.trim().toLowerCase()]));
export const readGoogle = (country: string, appId: string) => caches.game(JSON.stringify([country, appId]));
