/**
 * Opens PlayQuest with no terminal work: installs and builds when needed, starts the server in the
 * background, then opens the browser. If it is already running, it only opens the browser.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const nextBin = path.join('node_modules', 'next', 'dist', 'bin', 'next');
const PORTS = Array.from({ length: 10 }, (_, i) => 3777 + i);
const url = (port) => `http://localhost:${port}`;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 'ours', 'free', or 'other' when a different program uses the port. */
async function probe(port) {
  try {
    const response = await fetch(`${url(port)}/api/settings`, { signal: AbortSignal.timeout(3000) });
    const body = await response.json();
    return body?.settings?.country && 'editable' in body ? 'ours' : 'other';
  } catch (error) {
    return error?.cause?.code === 'ECONNREFUSED' || error?.cause?.errors?.every((e) => e.code === 'ECONNREFUSED')
      ? 'free'
      : 'other';
  }
}

function newest(target) {
  const info = statSync(target);
  if (!info.isDirectory()) return info.mtimeMs;
  return Math.max(0, ...readdirSync(target).map((name) => newest(path.join(target, name))));
}

function needsBuild() {
  const stamp = path.join('.next', 'BUILD_ID');
  if (!existsSync(stamp)) return true;
  const sources = ['app', 'components', 'lib', 'next.config.ts', 'package-lock.json'];
  return Math.max(...sources.map(newest)) > statSync(stamp).mtimeMs;
}

/** npm writes its own copy of the lock file last, so a missing or older one means an unfinished or outdated install. */
function needsInstall() {
  const stamp = path.join('node_modules', '.package-lock.json');
  return !existsSync(nextBin) || !existsSync(stamp) || statSync('package-lock.json').mtimeMs > statSync(stamp).mtimeMs;
}

function step(message, command, args, options = {}) {
  console.log(`  ${message}`);
  const result = spawnSync(command, args, { encoding: 'utf8', ...options });
  if (result.status !== 0) {
    console.error(result.stdout ?? '', result.stderr ?? '', result.error?.message ?? '');
    throw new Error('That step failed. The details are above.');
  }
}

function openBrowser(address) {
  if (process.env.PLAYQUEST_NO_BROWSER) return console.log(`  Ready at ${address}`);
  const [command, args] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', address]]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', [address]];
  spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

async function findPort() {
  for (const port of PORTS) {
    const state = await probe(port);
    if (state !== 'other') return { port, running: state === 'ours' };
  }
  throw new Error(`Ports ${PORTS[0]}-${PORTS.at(-1)} are all in use by other programs.`);
}

async function main() {
  console.log('\n  PlayQuest Explorer\n');
  if (parseInt(process.versions.node) < 24)
    throw new Error(`PlayQuest needs Node.js 24 or newer, and this is ${process.versions.node}. Get it from https://nodejs.org`);
  const install = needsInstall();
  const build = install || needsBuild();
  const { port, running } = await findPort();
  if (running && !build) return openBrowser(url(port));
  if (running) {
    // Before installing: Windows cannot replace files that are in use.
    console.log('  The app has changed, restarting...');
    await fetch(`${url(port)}/api/shutdown`, { method: 'POST' });
    for (let i = 0; i < 40 && (await probe(port)) === 'ours'; i++) await sleep(250);
  }
  if (install)
    step('Installing (a few minutes the first time)...', 'npm', ['install', '--no-audit', '--no-fund'], {
      shell: process.platform === 'win32',
    });
  if (build) step('Preparing the app (only after changes)...', process.execPath, [nextBin, 'build']);

  console.log('  Starting...');
  mkdirSync('.playquest', { recursive: true });
  const log = openSync(path.join('.playquest', 'server.log'), 'w');
  // Only this computer can connect, and the page is allowed to change settings.
  spawn(process.execPath, [nextBin, 'start', '-H', '127.0.0.1', '-p', String(port)], {
    detached: true,
    windowsHide: true,
    stdio: ['ignore', log, log],
    env: { ...process.env, PLAYQUEST_LOCAL: '1' },
  }).unref();
  for (let i = 0; i < 120; i++) {
    if ((await probe(port)) === 'ours') return openBrowser(url(port));
    await sleep(250);
  }
  throw new Error('The app did not start. See .playquest/server.log for details.');
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(`\n  ${error.message}\n`);
    process.exit(1);
  },
);
