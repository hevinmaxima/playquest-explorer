/**
 * The free daily job: reads the top charts and the watchlist, adds today's numbers to
 * data/snapshots.json (30 days are kept) and writes public/data/games.json for the page.
 *   npm run catalog:update
 * .github/workflows/daily-scrape.yml runs it every day. Settings, all optional:
 *   PLAY_COUNTRY   store country, such as us or in (us)
 *   PLAY_LANG      language of the listings (en)
 *   CATALOG_LIMIT  number of games to track, 1 to 3000 (1500)
 *   CATALOG_ROOT   folder that holds data/ and public/ (this project)
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseWatchlist, runCatalogJob } from '../lib/catalog-job.ts';
import { parseSnapshots, stringifySnapshots } from '../lib/snapshots.ts';

const root = process.env.CATALOG_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = {
  watchlist: path.join(root, 'data', 'watchlist.json'),
  snapshots: path.join(root, 'data', 'snapshots.json'),
  catalog: path.join(root, 'public', 'data', 'games.json'),
};

/** Null when there is no such file yet. A damaged file stops the job, so that no history is lost. */
async function read(file, parse) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  return parse(text);
}

/** Written next to the target first, so a crash can never leave half a file behind. */
async function save(file, text) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, text);
  await rename(`${file}.tmp`, file);
}

const country = (process.env.PLAY_COUNTRY || 'us').trim().toLowerCase();
if (!/^[a-z]{2}$/.test(country)) throw new Error(`PLAY_COUNTRY must be a two-letter code such as us or in, not "${country}".`);
const limit = Math.min(Math.max(Math.round(Number(process.env.CATALOG_LIMIT)) || 1500, 1), 3000);

const watchlist = (await read(files.watchlist, parseWatchlist)) ?? { ids: [], invalid: [] };
if (watchlist.invalid.length) console.warn(`Skipped in the watchlist, not an app id: ${watchlist.invalid.join(', ')}`);

const { catalog, snapshots } = await runCatalogJob({
  locale: { lang: process.env.PLAY_LANG || 'en', country },
  watchlist: watchlist.ids,
  limit,
  snapshots: await read(files.snapshots, parseSnapshots),
  previous: await read(files.catalog, JSON.parse),
  log: console.log,
});
await save(files.snapshots, stringifySnapshots(snapshots));
// One game per line keeps the daily changes in Git small.
const { games, ...about } = catalog;
await save(files.catalog, `${JSON.stringify(about).slice(0, -1)},"games":[\n${games.map((g) => JSON.stringify(g)).join(',\n')}\n]}\n`);
