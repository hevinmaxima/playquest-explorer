import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Settings and the library live here, next to the app and outside version control. */
export const root = /* turbopackIgnore: true */ process.cwd();
export const home = process.env.PLAYQUEST_HOME || path.join(/* turbopackIgnore: true */ root, '.playquest');

/** Reads a file that ships with the app. */
export const readBundled = async (name: string): Promise<unknown> =>
  JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ root, 'data', name), 'utf8'));

export async function readJson(name: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ home, name), 'utf8'));
  } catch {
    return null;
  }
}

/** Writes to a temporary file first, so a crash can never leave half a file behind. */
export async function writeJson(name: string, value: unknown) {
  await mkdir(home, { recursive: true });
  const target = path.join(/* turbopackIgnore: true */ home, name);
  await writeFile(`${target}.tmp`, JSON.stringify(value));
  await rename(`${target}.tmp`, target);
}

/** Next.js may load a module once per route, so anything shared is kept on globalThis. */
export function shared<T>(key: string, create: () => T): T {
  const store = ((globalThis as { __playquest?: Record<string, unknown> }).__playquest ??= {});
  return (store[key] ??= create()) as T;
}
