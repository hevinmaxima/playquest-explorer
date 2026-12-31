import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { root, shared } from '../server/store';
import { joinMonths, parseSnapshots, type Snapshots } from '../snapshots';

const memory = shared('files', () => new Map<string, { changedAt: number; value: Promise<unknown> }>());

/**
 * Reads a file that a scheduled job may replace while the app runs. It is only parsed again after it
 * changed. Resolves to null when it does not exist or cannot be understood.
 */
export async function readFresh<T>(parts: string[], parse: (text: string) => T): Promise<T | null> {
  const file = path.join(/* turbopackIgnore: true */ root, ...parts);
  try {
    const changedAt = (await stat(file)).mtimeMs;
    let known = memory.get(file);
    if (known?.changedAt !== changedAt) {
      known = { changedAt, value: readFile(file, 'utf8').then(parse) };
      memory.set(file, known);
      known.value.catch((error) => console.error(`Cannot use ${file}:`, error));
    }
    return (await known.value) as T;
  } catch {
    return null;
  }
}

/** The daily job's history, newest `months` files only. Null when there is none for this country. */
export async function readHistory(country: string, months: number): Promise<Snapshots | null> {
  const folder = path.join(/* turbopackIgnore: true */ root, 'data', 'history');
  const names = (await readdir(folder).catch(() => [])).filter((n) => /^\d{4}-\d{2}\.json$/.test(n)).sort().slice(-months);
  const files = await Promise.all(names.map((n) => readFresh(['data', 'history', n], parseSnapshots)));
  // Until the daily job has moved it, the first version's single file holds the days so far.
  if (names.length === 0) files.push(await readFresh(['data', 'snapshots.json'], parseSnapshots));
  return joinMonths(files.filter((f) => f !== null), country);
}
