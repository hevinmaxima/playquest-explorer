import { beforeEach, expect, it, vi } from 'vitest';

const google = vi.hoisted(() => ({
  fetchApp: vi.fn(), fetchExtras: vi.fn(), fetchSearch: vi.fn(), fetchNewestReviews: vi.fn(), fetchPermissions: vi.fn(),
  fetchSimilar: vi.fn(), fetchDeveloper: vi.fn(), isNotFound: (e: unknown) => String(e).includes('404'),
}));
vi.mock('../lib/gplay', () => google);

import { inspectGame } from '@/lib/adapters/inspect';
import type { GameDetail } from '@/lib/types';
import { game } from './helpers';

const listed = (appId: string) => ({ appId, title: appId, icon: '', developer: 'D', score: 4.44, price: 0, currency: 'USD' });
const nothing = { game: null, detail: async () => null, find: () => null };
let n = 0;
let id = '';

beforeEach(() => {
  id = `com.test.app${n++}`;
  google.fetchApp.mockImplementation(async (appId: string) => ({ appId, title: 'T', developer: 'D', developerId: '42', icon: '', genreId: 'GAME_WORD', score: 4.6 }));
  google.fetchExtras.mockResolvedValue([[], { sharedData: [{ type: 'Location', data: 'Approximate location', purpose: 'Ads', optional: true }], collectedData: [], securityPractices: [] }]);
  google.fetchNewestReviews.mockResolvedValue([{ id: '1', userName: 'Ada B', date: '2026-12-20T00:00:00Z', score: 1, text: 'crashes a lot' }]);
  google.fetchPermissions.mockResolvedValue([{ permission: 'full network access', type: 'Other' }]);
  google.fetchSimilar.mockResolvedValue([listed('com.other.one')]);
  google.fetchDeveloper.mockImplementation(async () => [listed(id), listed('com.studio.two')]);
});

it('combines every look-up, and adds what the catalog knows', async () => {
  const known = game({ appId: 'com.other.one', hasAds: true });
  const found = (await inspectGame('us', id, { ...nothing, find: (x) => (x === known.appId ? known : null) }))!;
  expect(found).toMatchObject({
    source: 'live', partial: false,
    sentiment: { sampleSize: 1, scoreDrift: -3.6, behaviorFlags: { crashes: 100 } },
    privacy: { declared: true, dataShared: [{ data: 'Approximate location', optional: true }], permissions: [{ id: 'network' }] },
  });
  expect(found.sameGameplay[0]).toMatchObject({ appId: 'com.other.one', hasAds: true });
  expect(found.sameDeveloper.map((g) => g.appId)).toEqual(['com.studio.two']);
  await inspectGame('us', id, nothing);
  expect(google.fetchDeveloper).toHaveBeenCalledWith('42', expect.any(Number), expect.anything());
});

it('keeps the rest when one look-up fails, and asks again next time', async () => {
  google.fetchNewestReviews.mockRejectedValueOnce(new Error('busy'));
  expect(await inspectGame('us', id, nothing)).toMatchObject({ partial: true, sentiment: null, sameGameplay: [{ appId: 'com.other.one' }] });
  expect(await inspectGame('us', id, nothing)).toMatchObject({ partial: false, sentiment: { sampleSize: 1 } });
});

it('falls back to marked demo figures, with real reviews only', async () => {
  google.fetchApp.mockRejectedValue(new Error('offline'));
  const g = game({ appId: id, hasAds: true });
  const review = { id: 'r', author: 'A.', date: '2026-01-01', score: 5, text: 'Nice', helpful: 0 };
  const found = (await inspectGame('us', id, { ...nothing, game: g, detail: async () => ({ ...g, reviews: [review], dataSafety: null }) as unknown as GameDetail }))!;
  expect(found).toMatchObject({ source: 'demo', reviews: [review], privacy: { declared: false, permissions: null } });
  expect(await inspectGame('us', id, { ...nothing, game: g })).toMatchObject({ reviews: [], sentiment: found.sentiment });
  await expect(inspectGame('us', id, nothing)).rejects.toThrow('offline');
});

it('reports a game that does not exist', async () => {
  google.fetchApp.mockRejectedValue(new Error('App not found (404)'));
  expect(await inspectGame('us', id, nothing)).toBeNull();
});
