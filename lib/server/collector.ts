import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, openSync } from 'node:fs';
import path from 'node:path';
import type { CollectorStatus } from '../library/collector';
import { SPEEDS, type Settings } from '../settings';
import { getLibrary, libraryFile } from './library';
import { getSettings, isEditable } from './settings';
import { home, root, shared } from './store';

interface Running {
  child: ChildProcess;
  key: string;
  startedAt: number;
}

/** Shown until a new process sends its first report. */
const STARTING: CollectorStatus = {
  phase: 'starting', pages: 0, added: 0, perMinute: 0, files: 0, filesTotal: 0, queue: 0, retryAt: null, updatedAt: 0,
};
const state = shared('collector', () => ({
  running: null as Running | null,
  /** A process that was told to stop but is still saving. */
  stopping: null as Promise<void> | null,
  syncing: Promise.resolve(),
  failed: false,
  endedAt: 0,
}));

/** After finishing everything, look for new games again this often. */
const CHECK_AGAIN = 6 * 3_600_000;
const keyOf = (s: Settings) => `${s.country}|${s.speed}|${s.dailyGb}`;

function stop(): Promise<void> {
  const { running } = state;
  if (!running) return state.stopping ?? Promise.resolve();
  state.running = null;
  const { child } = running;
  state.stopping = new Promise<void>((resolve) => {
    const giveUp = setTimeout(() => child.kill('SIGKILL'), 20_000);
    child.once('exit', () => {
      clearTimeout(giveUp);
      state.stopping = null;
      resolve();
    });
    if (child.exitCode !== null) child.emit('exit');
    else if (child.connected) child.send('stop');
  });
  return state.stopping;
}

async function start(settings: Settings) {
  // Creates the file, and fills it with the bundled games, before a second process opens it.
  await getLibrary(settings.country);
  mkdirSync(home, { recursive: true });
  const log = openSync(path.join(/* turbopackIgnore: true */ home, 'collector.log'), 'w');
  const script = path.join(/* turbopackIgnore: true */ root, 'scripts', 'collect.ts');
  const parallel = SPEEDS.find((s) => s.id === settings.speed)!.parallel;
  const child = spawn(process.execPath, [script, libraryFile(settings.country), settings.country, String(parallel), String(settings.dailyGb)], {
    stdio: ['ignore', log, log, 'ipc'],
    windowsHide: true,
    env: { ...process.env, NODE_OPTIONS: '' },
  });
  const running: Running = { child, key: keyOf(settings), startedAt: Date.now() };
  state.running = running;
  state.failed = false;
  const ended = (failed: boolean) => {
    if (state.running !== running) return;
    state.running = null;
    state.failed = failed;
    state.endedAt = Date.now();
  };
  child.once('exit', (code) => ended(code !== 0));
  child.once('error', () => ended(true));
}

/** Makes reality match the settings: starts, stops or restarts the collector when needed. */
export function syncCollector(restartFinished = false): Promise<void> {
  // One at a time, or two requests arriving together could start two collectors.
  state.syncing = state.syncing.catch(() => {}).then(() => sync(restartFinished));
  return state.syncing;
}

async function sync(restartFinished: boolean): Promise<void> {
  if (!isEditable()) return;
  const settings = await getSettings();
  const wanted = settings.collecting ? keyOf(settings) : null;
  if (state.running && state.running.key !== wanted) await stop();
  await state.stopping;
  if (!wanted || state.running) return;
  const rested = Date.now() - state.endedAt > CHECK_AGAIN;
  if (state.endedAt === 0 || rested || restartFinished) await start(settings);
}

export const stopCollector = stop;

export async function collectorStatus() {
  const last = (await getLibrary()).getMeta<CollectorStatus>('collector');
  const { running } = state;
  // A report from before this start belongs to an earlier run.
  const status = running && (!last || last.updatedAt < running.startedAt) ? STARTING : last;
  return { collector: status && { ...status, running: running !== null }, collectorFailed: state.failed };
}
