import { beforeEach, expect, it, vi } from 'vitest';

const google = vi.hoisted(() => ({
  fetchApp: vi.fn(),
  fetchChart: vi.fn(),
  fetchExtras: vi.fn(async () => [[], null]),
  isNotFound: (e: unknown) => String(e).includes('404'),
}));
vi.mock('../lib/gplay.ts', () => google);
vi.mock('../data/seed-ids.ts', () => ({ SEED_IDS: ['com.seed.a', 'com.seed.b'] }));

import { buildSnapshot } from '@/lib/snapshot';

const locale = { lang: 'en', country: 'in' };
const app = (appId: string) => ({ appId, title: appId, developer: 'D', icon: '', genreId: 'GAME_WORD' });
const chart = Array.from({ length: 20 }, (_, i) => `com.chart.g${i}`);

beforeEach(() => {
  google.fetchChart.mockResolvedValue(chart);
  google.fetchApp.mockImplementation(async (id: string) => app(id));
});

it('combines seeds, charts and known games without duplicates', async () => {
  const s = await buildSnapshot(locale, ['com.known.x', 'com.chart.g0']);
  expect(s.games.map((g) => g.appId).sort()).toEqual(['com.seed.a', 'com.seed.b', ...chart, 'com.known.x'].sort());
  expect(Object.keys(s.details).sort()).toEqual(['com.seed.a', 'com.seed.b']);
  expect(s.country).toBe('in');
});

it('accepts games that are not sold in a country, but not a bad connection', async () => {
  const failFor = (message: string) =>
    google.fetchApp.mockImplementation(async (id: string) => {
      if (/g[0-9]$/.test(id)) throw new Error(message);
      return app(id);
    });
  failFor('App not found (404)');
  expect((await buildSnapshot(locale)).games).toHaveLength(12);
  failFor('socket hang up');
  await expect(buildSnapshot(locale)).rejects.toThrow('could not be fetched');
});

it('stops asking Google once cancelled', async () => {
  const controller = new AbortController();
  google.fetchApp.mockClear();
  const run = buildSnapshot(locale, [], (done) => done === 1 && controller.abort(), controller.signal);
  await expect(run).rejects.toThrow();
  expect(google.fetchApp.mock.calls.length).toBeLessThanOrEqual(12);
});
