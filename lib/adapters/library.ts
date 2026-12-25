import { demoHistory } from '../demo';
import { joinGrowth } from '../growth';
import { toSummary } from '../normalize';
import { getLibrary } from '../server/library';
import { getSettings, isEditable } from '../server/settings';
import { bundledDetail } from '../server/store';
import { relatedGames } from '../similar';
import type { Game, GameDetail } from '../types';
import { fetchGames, readGoogle, searchGoogle } from './google';
import { inspectGame } from './inspect';
import type { GameDataAdapter } from './types';

/** Only the bundled games have growth here, and it is simulated. */
const withGrowth = (detail: GameDetail, known: Game | null): GameDetail =>
  known?.growthSource === 'demo'
    ? { ...joinGrowth(detail, known), installHistory: demoHistory(known, known.growthAsOf!) }
    : detail;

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
      return detail && withGrowth(detail, library.getGame(appId));
    } catch (error) {
      // Offline: the hand-picked games ship with full details.
      const bundled = known && (await bundledDetail(appId));
      if (bundled) return withGrowth({ ...bundled, ...known }, known);
      throw error;
    }
  },

  async getRelated(appId) {
    const library = await getLibrary();
    const game = library.getGame(appId);
    if (!game) return { gameplay: [], ecosystem: [], fairer: [], studio: [] };
    return relatedGames(game, library.popularIn(game.genre), library.byDeveloper(game.developer));
  },

  async inspect(appId) {
    const library = await getLibrary();
    const game = library.getGame(appId);
    if (!game && !isEditable()) return null;
    return inspectGame((await getSettings()).country, appId, {
      game,
      detail: () => bundledDetail(appId),
      find: (id) => library.getGame(id),
    });
  },

  async status() {
    const [library, { country }] = await Promise.all([getLibrary(), getSettings()]);
    // Nothing was added to the bundled games yet.
    const untouched = !library.getMeta('collector') && library.listedGames() === 0;
    return { kind: untouched ? 'seed' : 'library', updatedAt: library.asOf(), games: library.size(), country };
  },
};
