import { spawn, type ChildProcess } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ImportProgress } from '../library/import';
import { getLibrary, libraryFile } from './library';
import { getSettings, isEditable } from './settings';
import { home, root, shared } from './store';

/** AppGoblin's list of November 2025, see data/README.md. */
const BUNDLED = 'app-list.tsv.gz';
const MAX_BYTES = 2_000_000_000;

const state = shared('import', () => ({ child: null as ChildProcess | null, country: '', receiving: false }));

function run(country: string, file: string, name: string, done: () => Promise<void> | void) {
  const script = path.join(/* turbopackIgnore: true */ root, 'scripts', 'import-list.ts');
  const child = spawn(process.execPath, [script, libraryFile(country), country, file, name], {
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    windowsHide: true,
    env: { ...process.env, NODE_OPTIONS: '' },
  });
  state.child = child;
  state.country = country;
  const ended = () => {
    if (state.child !== child) return;
    state.child = null;
    void done();
  };
  child.once('exit', ended);
  child.once('error', ended);
}

/** Every new library takes in the list that ships with the app. Repeats itself if it was cut short. */
export async function importBundledList() {
  if (!isEditable() || state.child || state.receiving) return;
  const { country } = await getSettings();
  const library = await getLibrary(country);
  if (library.getMeta<boolean>('bundledList') || state.child) return;
  run(country, path.join(/* turbopackIgnore: true */ root, 'data', BUNDLED), 'the built-in list', () => {
    if (library.getMeta<ImportProgress>('import')?.finished) library.setMeta('bundledList', true);
  });
}

/** Saves an uploaded list next to the library, imports it, and removes the file again. */
export async function importUpload(name: string, body: ReadableStream<Uint8Array>): Promise<'started' | 'busy' | 'unsupported' | 'too-big'> {
  const type = /\.(tsv|csv|txt)(\.(gz|xz))?$/i.exec(name)?.[0].toLowerCase();
  if (!type) return 'unsupported';
  if (state.child || state.receiving) return 'busy';
  state.receiving = true;
  try {
    await mkdir(home, { recursive: true });
    for (const old of await readdir(home)) if (old.startsWith('upload.')) await rm(path.join(/* turbopackIgnore: true */ home, old));
    const file = path.join(/* turbopackIgnore: true */ home, `upload${type}`);
    let size = 0;
    const limited = async function* (source: AsyncIterable<Uint8Array>) {
      for await (const chunk of source) {
        size += chunk.length;
        if (size > MAX_BYTES) throw new Error('too big');
        yield chunk;
      }
    };
    try {
      await pipeline(Readable.fromWeb(body as unknown as Parameters<typeof Readable.fromWeb>[0]), limited, createWriteStream(file));
    } catch (error) {
      await rm(file, { force: true });
      if (size > MAX_BYTES) return 'too-big';
      throw error;
    }
    const { country } = await getSettings();
    await getLibrary(country);
    run(country, file, name.slice(0, 100), () => rm(file, { force: true }));
    return 'started';
  } finally {
    state.receiving = false;
  }
}

export async function importStatus(): Promise<(ImportProgress & { running: boolean }) | null> {
  const { country } = await getSettings();
  const last = (await getLibrary(country)).getMeta<ImportProgress>('import');
  const running = state.child !== null && state.country === country;
  if (running && (!last || last.finished))
    return { name: '', rows: 0, games: 0, others: 0, finished: false, problem: null, updatedAt: 0, running };
  return last && { ...last, running };
}

export const stopImport = () => state.child?.kill();
