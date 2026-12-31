import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { readFresh, readHistory } from '../adapters/files';
import { Library } from '../library/library';
import { seedGames, type SeedFile } from '../seed';
import { HISTORY_MONTHS, type CatalogFile } from '../snapshots';
import { getSettings } from './settings';
import { home, readBundled, shared } from './store';

const open = shared('libraries', () => new Map<string, Promise<Library>>());

export const libraryFile = (country: string) =>
  path.join(/* turbopackIgnore: true */ home, `library-${country}.db`);

async function openLibrary(country: string): Promise<Library> {
  let library: Library;
  try {
    mkdirSync(home, { recursive: true });
    library = new Library(libraryFile(country));
  } catch (error) {
    // Some hosts have no writable disk. The games that ship with the app still work from memory.
    console.error('Cannot open the library on disk, using memory instead:', error);
    library = new Library(':memory:');
  }
  // The bundled games carry US prices, so other countries start empty and are collected.
  if (country === 'us' && library.size() === 0) {
    const file = (await readBundled('catalog.json')) as SeedFile;
    library.addGames(seedGames(file), Date.parse(file.asOf));
    library.setMeta('asOf', file.asOf);
    library.setMeta('demoGrowth', true);
  } else if (country === 'us' && !library.getMeta('demoGrowth')) {
    const { asOf, games } = (await readBundled('catalog.json')) as SeedFile;
    library.addDemoGrowth(games.map((g) => g.appId), asOf);
    library.setMeta('demoGrowth', true);
  }
  return library;
}

const merged = shared('merged-daily', () => new Map<string, CatalogFile>());

/** Takes over the daily job's measurements after a new file arrived, usually with `git pull`. */
async function mergeDaily(country: string, library: Library) {
  const file = await readFresh(['public', 'data', 'games.json'], (text) => JSON.parse(text) as CatalogFile);
  if (!file || merged.get(country) === file || file.country !== country || !Array.isArray(file.games)) return;
  merged.set(country, file);
  try {
    library.mergeDaily(file, (await readHistory(country, HISTORY_MONTHS))?.days ?? []);
  } catch (error) {
    // The library works without it; the next file gets another chance.
    console.error('Cannot use the daily file:', error);
  }
}

export async function getLibrary(country?: string): Promise<Library> {
  const key = country ?? (await getSettings()).country;
  let library = open.get(key);
  if (!library) {
    library = openLibrary(key);
    open.set(key, library);
    library.catch(() => open.delete(key));
  }
  await mergeDaily(key, await library);
  return library;
}
