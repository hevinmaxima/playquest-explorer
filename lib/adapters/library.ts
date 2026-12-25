import { toSummary } from '../normalize';
import { getLibrary } from '../server/library';
import { getSettings, isEditable } from '../server/settings';
import { readBundled, shared } from '../server/store';
import { similarGames } from '../similar';
import type { GameDetail } from '../types';
import { fetchGames, readGoogle, searchGoogle } from './google';
import type { GameDataAdapter } from './types';

const bundled = shared('bundled-details', () => ({ value: null as Promise<unknown> | null }));
const bundledDetails = () =>
  (bundled.value ??= readBundled('details.json').catch(() => ({}))) as Promise<Record<string, GameDetail>>;

/**
 * The default: a library on this computer. It starts with the bundled games, works offline, and
 * grows while the collector runs. Opening or searching for a game may also ask Google Play.
 */
export const libraryAdapter: GameDataAdapter = {
  mode: 'mock',

  async query(state, saved, offset) {
    const library = await getLibrary();
    if (state.filters.savedOnly && offset === 0 && isEditable()) {
      // Bookmarks made in another country's library are looked up, so they do not go missing.
      const missing = library.missing(saved).slice(0, 20);
      if (missing.length) library.addGames(await fetchGames(missing, (await getSettings()).country));
    }
    return library.query(state, saved, offset, isEditable());
  },

  all: async (state, saved) => (await getLibrary()).export(state, saved),

  async search(query) {
    // When hosted for others, visitors must not be able to send requests to Google.
    if (!isEditable()) return 0;
    const library = await getLibrary();
    const games = await searchGoogle((await getSettings()).country, query);
    const missing = new Set(library.missing(games.map((g) => g.appId)));
    library.addGames(games.filter((g) => missing.has(g.appId)));
    return missing.size;
  },

  async getGame(appId) {
    const library = await getLibrary();
    const known = library.getGame(appId);
    if (!known && !isEditable()) return null;
    try {
      const detail = await readGoogle((await getSettings()).country, appId);
      if (detail && isEditable()) library.addGames([toSummary(detail)]);
      return detail;
    } catch (error) {
      // Offline: the hand-picked games ship with full details.
      const details = await bundledDetails();
      if (known && Object.hasOwn(details, appId)) return { ...details[appId]!, ...known };
      throw error;
    }
  },

  async getSimilar(appId) {
    const library = await getLibrary();
    const game = library.getGame(appId);
    return game ? similarGames(game, library.popularIn(game.genre)) : [];
  },
};
