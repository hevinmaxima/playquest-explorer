/**
 * The free daily job: reads the top charts and the watchlist, adds today's numbers to
 * data/history (one file per month, 12 are kept) and writes public/data/games.json for the page.
 *   npm run catalog:update
 * .github/workflows/daily-scrape.yml runs it every day. Settings, all optional:
 *   PLAY_COUNTRY   store country, such as us or in (us)
 *   PLAY_LANG      language of the listings (en)
 *   CATALOG_LIMIT  number of games to track, 1 to 3000 (1500)
 *   REVIEWS_PER_DAY  games whose newest reviews are counted, 0 for none (a seventh of the games)
 *   CATALOG_ROOT   folder that holds data/ and public/ (this project)
 */
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseWatchlist, runCatalogJob } from '../lib/catalog-job.ts';
import { byMonth, HISTORY_MONTHS, joinMonths, parseSnapshots, stringifySnapshots } from '../lib/snapshots.ts';

const root = process.env.CATALOG_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = {
  watchlist: path.join(root, 'data', 'watchlist.json'),
  history: path.join(root, 'data', 'history'),
  /** Where the first version kept everything. Moved into data/history on the first run. */
  oldSnapshots: path.join(root, 'data', 'snapshots.json'),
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

const monthFiles = async () => {
  const names = await readdir(files.history).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  return names.filter((name) => /^\d{4}-\d{2}\.json$/.test(name)).sort();
};
const historyFile = (name) => path.join(files.history, name);
// Two months are enough to work out growth, and the only ones that can still change.
const recent = await Promise.all((await monthFiles()).slice(-2).map((name) => read(historyFile(name), parseSnapshots)));
const old = await read(files.oldSnapshots, parseSnapshots);
const known = new Set(recent.flatMap((file) => file.days.map((d) => `${file.country} ${d.date}`)));
if (old) recent.push({ ...old, days: old.days.filter((d) => !known.has(`${old.country} ${d.date}`)) });

const history = joinMonths(recent, country);
if (recent.length && !history) console.log(`The country changed to ${country}, so the history starts over.`);

const { catalog, snapshots } = await runCatalogJob({
  locale: { lang: process.env.PLAY_LANG || 'en', country },
  watchlist: watchlist.ids,
  limit,
  reviewsPerDay: process.env.REVIEWS_PER_DAY?.trim() ? Math.min(Math.max(Math.round(Number(process.env.REVIEWS_PER_DAY)) || 0, 0), 1000) : undefined,
  snapshots: history,
  previous: await read(files.catalog, JSON.parse),
  log: console.log,
});
for (const [month, days] of byMonth(snapshots)) await save(historyFile(`${month}.json`), stringifySnapshots(days));
for (const name of (await monthFiles()).slice(0, -HISTORY_MONTHS)) await rm(historyFile(name));
// Only once its days are safe in the new files.
if (old?.country === country) await rm(files.oldSnapshots);
// One game per line keeps the daily changes in Git small.
const { games, ...about } = catalog;
await save(files.catalog, `${JSON.stringify(about).slice(0, -1)},"games":[\n${games.map((g) => JSON.stringify(g)).join(',\n')}\n]}\n`);
