import { expect, it, vi } from 'vitest';
import { Budget } from '@/lib/library/budget';
import { Collector, type CollectorOptions, type CollectorStatus, type PageSource } from '@/lib/library/collector';
import { Library, PRIORITY } from '@/lib/library/library';
import { listNote, ListPass } from '@/lib/library/list-pass';
import { completeGame } from '@/lib/growth';
import { game } from './helpers';

const DAY = 86_400_000;
const NOON = new Date(2026, 11, 31, 12).getTime();
const name = (edition: string, i: number, of: number) => `https://play.google.com/sitemaps/play_sitemaps_${edition}-${String(i).padStart(5, '0')}-of-${of}.xml.gz`;

/** A store whose list has 50 files of 3 apps, and can publish a new edition. */
function google(apps = Array.from({ length: 150 }, (_, i) => `com.studio.game${i}`)) {
  const state = { edition: 'A', apps, gone: new Set<string>() };
  const of = 50;
  return {
    state,
    sitemapIndex: vi.fn(async () => Array.from({ length: of }, (_, i) => name(state.edition, i, of))),
    sitemapFile: vi.fn(async (url: string) => {
      const [, edition, i] = /sitemaps_(\w)-(\d{5})/.exec(url)!;
      if (state.gone.has(edition!)) throw Object.assign(new Error('gone'), { status: 404 });
      return state.apps.filter((_, k) => k % of === Number(i));
    }),
  };
}
const finish = async (pass: ListPass) => {
  for (let i = 0; i < 9 && pass.due(); i++) await pass.step(() => PRIORITY.fresh);
};

it('only remembers ids the first time, and queues exactly the added apps the next', async () => {
  const library = new Library(':memory:');
  const source = google();
  let now = NOON;
  const pass = new ListPass(library, source, () => now);
  await finish(pass);
  expect(library.queueLength()).toBe(0);
  expect(listNote(library)).toMatchObject({ completed: 1, finishedAt: NOON, pass: null, found: 0 });
  expect(source.sitemapFile).toHaveBeenCalledTimes(50);

  now += 6 * DAY;
  expect(pass.due()).toBe(false);
  now += DAY;
  expect(pass.due()).toBe(true);
  // One app is new, one was removed, and the rest changed places.
  source.state.edition = 'B';
  source.state.apps = ['com.brand.newgame', ...source.state.apps.slice(1)].reverse();
  await finish(pass);
  expect(library.nextInQueue(9).map((e) => e.appId)).toEqual(['com.brand.newgame']);
  expect(listNote(library)).toMatchObject({ completed: 2, found: 1 });
});

it('carries on at the same file after a restart, even when a newer edition is out', async () => {
  const library = new Library(':memory:');
  const source = google();
  await new ListPass(library, source, () => NOON).step(() => 1);
  source.state.edition = 'B';
  await finish(new ListPass(library, source, () => NOON));
  const read = source.sitemapFile.mock.calls.map(([url]) => url);
  expect(new Set(read).size).toBe(50);
  expect(read.every((url) => url.includes('_A-'))).toBe(true);
});

it('starts over when its edition is gone, and still knows the ids it saw', async () => {
  const library = new Library(':memory:');
  const source = google();
  const pass = new ListPass(library, source, () => NOON);
  await pass.step(() => 1);
  source.state.edition = 'B';
  source.state.gone.add('A');
  await pass.step(() => 1);
  expect(listNote(library)).toMatchObject({ completed: 0, restarts: 1, pass: { next: 0 } });
  expect(library.markSeen(source.state.apps.slice(0, 1))).toEqual([]);
  await finish(pass);
  expect(listNote(library)).toMatchObject({ completed: 1, restarts: 0 });
});

/* ---------- Inside the collector ---------- */

function run(library: Library, { page, sitemapFile, ...over }: Partial<CollectorOptions> & Partial<Pick<PageSource, 'page' | 'sitemapFile'>> = {}) {
  const order: string[] = [];
  const phases: CollectorStatus['phase'][] = [];
  const clock = { now: NOON };
  let bytes = 0;
  const list = google();
  const source: PageSource = {
    ...list,
    page: page ?? (async (appId) => {
      order.push(appId);
      bytes += 100;
      return { game: completeGame(game({ appId, released: '2026-12-20' }), 5, new Date(clock.now).toISOString()), links: [] };
    }),
    sitemapFile: async (url) => {
      order.push('list');
      bytes += 10;
      return (sitemapFile ?? list.sitemapFile)(url);
    },
    isBusy: () => false,
  };
  const collector = new Collector(library, source, {
    parallel: 2, sampleFiles: 1, listAfter: 0, now: () => clock.now, sleep: async (ms) => void (clock.now += ms), traffic: () => bytes,
    onStatus: (s) => { if (phases.at(-1) !== s.phase) phases.push(s.phase); },
    ...over,
  });
  return { order, phases, clock, done: collector.run(new AbortController().signal) };
}

it('reads growing games first, then the list, then everything else', async () => {
  const library = new Library(':memory:');
  library.setMeta('sample', { files: 1, of: 50 });
  library.savePages([{ appId: 'com.growing', game: completeGame(game({ appId: 'com.growing', released: '2026-12-25' }), 90_000, '2026-12-29'), links: ['com.linked'] }], NOON - 2 * DAY);
  const { order, done } = run(library, { parallel: 1 });
  await done;
  expect(order[0]).toBe('com.growing');
  expect(order.slice(1, 51).every((what) => what === 'list')).toBe(true);
  expect(order[51]).toBe('com.linked');
});

it('rests at the daily limit and carries on after midnight', async () => {
  const library = new Library(':memory:');
  const { phases, clock, done, order } = run(library, { budget: new Budget(library, 2000, () => clock.now) });
  await done;
  expect(phases).toContain('resting');
  // Use is noted every 50 pages, which is 5,000 bytes here.
  expect((clock.now - NOON) / DAY).toBeGreaterThan(2);
  expect(library.size()).toBe(150);
  expect(order.filter((what) => what !== 'list')).toHaveLength(150);
});

it('reads the list beyond the limit once the owner allows it', async () => {
  const library = new Library(':memory:');
  library.setMeta('freeList', 0);
  library.setMeta('usage', { day: '2026-12-31', bytes: 9999 });
  const stop = new AbortController();
  const { clock, order, phases } = run(library, { budget: new Budget(library, 2000, () => clock.now), sleep: async () => { stop.abort(); await new Promise(() => {}); } });
  await vi.waitFor(() => expect(phases.at(-1)).toBe('resting'));
  expect(listNote(library).completed).toBe(1);
  expect(order.every((what) => what === 'list')).toBe(true);
  // It did not count, and does not apply to the next pass.
  expect(library.getMeta('usage')).toEqual({ day: '2026-12-31', bytes: 9999 });
});

it('shows popular games of a new library before reading the whole list', async () => {
  const library = new Library(':memory:');
  library.setMeta('sample', { files: 1, of: 50 });
  library.enqueue(['com.famous.a', 'com.famous.b', 'com.famous.c'].map((appId) => ({ appId, priority: PRIORITY.linked })));
  const { order, done } = run(library, { parallel: 1, listAfter: 2 });
  await done;
  expect(order.filter((what) => what === 'list').length).toBeGreaterThanOrEqual(50);
  expect(order.slice(0, 2).every((what) => what.startsWith('com.famous'))).toBe(true);
});

it('does not keep asking for a page that fails', async () => {
  const library = new Library(':memory:');
  library.savePages([{ appId: 'com.broken', game: completeGame(game({ appId: 'com.broken', released: '2026-12-25' }), 90_000, '2026-12-29'), links: [] }], NOON - 2 * DAY);
  let tries = 0;
  const { done } = run(library, {
    page: async (appId) => {
      if (appId === 'com.broken' && ++tries > 5) throw new Error('asked too often');
      if (appId === 'com.broken') throw new Error('strange page');
      return { game: completeGame(game({ appId, released: '2020-01-01' }), 5, '2026-12-31'), links: [] };
    },
  });
  await done;
  expect(tries).toBe(1);
  expect(library.dueWatched(NOON + DAY, 9)).toEqual(['com.broken']);
});

it('rests when the limit is reached in the middle of the list, and finishes it after midnight', async () => {
  const library = new Library(':memory:');
  // Each file is 10 bytes, so the first 40 of 50 already go beyond the limit.
  const { phases, clock, done } = run(library, { budget: new Budget(library, 300, () => clock.now) });
  await done;
  expect(phases.indexOf('resting')).toBeGreaterThan(phases.indexOf('listing'));
  expect(phases.filter((p) => p === 'done')).toHaveLength(1);
  expect(listNote(library).completed).toBe(1);
  expect(library.size()).toBe(150);
});

it('tries again when the list cannot be read for a while', async () => {
  const library = new Library(':memory:');
  let failures = 3;
  const list = google();
  const { done, phases } = run(library, {
    sitemapFile: async (url) => {
      if (failures-- > 0) throw new Error('offline');
      return list.sitemapFile(url);
    },
  });
  await done;
  expect(phases).toContain('waiting');
  expect(listNote(library).completed).toBe(1);
});

it('ends when everything was read, also after trouble with the very last page', async () => {
  const library = new Library(':memory:');
  library.setMeta('sample', { files: 1, of: 50 });
  const tries = new Map<string, number>();
  const { done, phases } = run(library, {
    parallel: 1,
    page: async (appId) => {
      tries.set(appId, (tries.get(appId) ?? 0) + 1);
      if (tries.get(appId) === 1) throw Object.assign(new Error('strange'), { status: 500 });
      return { game: null, links: [] };
    },
  });
  await done;
  expect(phases.at(-1)).toBe('done');
  expect(library.queueLength()).toBe(0);
});
