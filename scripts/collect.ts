/**
 * Runs the collector in its own process, so that reading pages never slows the app down.
 * Started and stopped by lib/server/collector.ts:  node scripts/collect.ts <database> <country> <parallel>
 */
import { SEED_IDS } from '../data/seed-ids.ts';
import { fetchPage, isBusy, isNotFound } from '../lib/gplay.ts';
import { Collector } from '../lib/library/collector.ts';
import { Library, PRIORITY } from '../lib/library/library.ts';
import { toGame } from '../lib/normalize.ts';
import { fetchSitemapFile, fetchSitemapIndex } from '../lib/sitemap.ts';

const [file, country, parallel] = process.argv.slice(2);
if (!file || !country) throw new Error('Usage: collect.ts <database> <country> <parallel>');

const library = new Library(file);
const stop = new AbortController();
// The app closed or pressed Pause. Work in progress is saved before leaving.
process.on('disconnect', () => stop.abort());
process.on('message', (message) => message === 'stop' && stop.abort());
process.on('SIGTERM', () => stop.abort());

// An empty library (a new country) should show well-known games within seconds.
if (library.size() === 0) library.enqueue(SEED_IDS.map((appId) => ({ appId, priority: PRIORITY.asked })));
const known = library.getMeta<boolean>('knownQueued') ? [] : library.readGames();
library.enqueueKnown([...new Set([...SEED_IDS, ...known])]);
library.setMeta('knownQueued', true);

const locale = { lang: process.env.PLAY_LANG || 'en', country };
const collector = new Collector(
  library,
  {
    async page(appId) {
      try {
        const { app, links } = await fetchPage(appId, locale);
        const game = toGame(app);
        return { game, links: game ? links : [] };
      } catch (error) {
        if (isNotFound(error)) return { game: null, links: [] };
        throw error;
      }
    },
    sitemapIndex: fetchSitemapIndex,
    sitemapFile: fetchSitemapFile,
    isBusy,
  },
  { parallel: Number(parallel) || 8, onStatus: (status) => library.setMeta('collector', status) },
);

await collector.run(stop.signal);
library.close();
process.exit(0);
