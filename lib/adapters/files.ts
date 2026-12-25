import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { root, shared } from '../server/store';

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
