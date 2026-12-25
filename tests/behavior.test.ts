import { describe, expect, it } from 'vitest';
import { analyzeReviews, signalsIn } from '@/lib/behavior';
import { comparisons } from '@/lib/compare';
import { hideName, toRecentReviews } from '@/lib/normalize';
import { groupPermissions } from '@/lib/permissions';
import { ecosystemGames, fairerGames } from '@/lib/similar';
import type { GameDetail } from '@/lib/types';
import { verdictsFor } from '@/lib/verdicts';
import { game } from './helpers';

describe('review signals', () => {
  it.each([
    ['Way too many ads, one after every level', 1, ['forcedAds']],
    ['An ad every 30 seconds', 5, ['forcedAds']],
    ['You can watch ads for rewards', 5, []],
    ['I love it, no ads at all', 5, ['f2pFriendly']],
    ['Total pay to win garbage', 1, ['payToWin']],
    ['Great and not pay to win', 5, ['f2pFriendly']],
    ['Never crashes, runs great', 5, []],
    ['Crashes on startup since the update', 1, ['crashes']],
    ['The game won’t open anymore', 1, ['crashes']],
    ['Drains my battery and my phone gets really hot', 2, ['battery']],
    ['Perfect for flights, works without wifi', 5, ['offlineFriendly']],
    ['Please add an offline mode', 4, []],
    ['It says no internet connection when I have wifi', 1, []],
    ['I downloaded it in 2019 and had a badly made roadster', 1, []],
    ['', 5, []],
  ] as const)('reads “%s” (%i★) as %j', (text, score, expected) => {
    expect(signalsIn(text, score)).toEqual(expected);
  });

  it('works out drift, reply rate and shares from the sample', () => {
    const raw = [5, 1, 1, 2].map((score, i) => ({
      id: String(i), date: '2026-12-20T10:00:00Z', score, userName: 'Maria Lopez', text: score === 1 ? 'so many ads' : null,
      replyText: i === 1 ? 'Hi Maria, sorry!' : null, replyDate: '2026-12-21T10:00:00Z',
    }));
    const reviews = toRecentReviews(raw, 60);
    expect(reviews[1]).toMatchObject({ author: 'M. L.', reply: { text: 'Hi M., sorry!', date: '2026-12-21' } });
    expect(analyzeReviews(reviews, 4.6)).toEqual({
      sampleSize: 4, recentAverageScore: 2.3, scoreDrift: -2.3, developerReplyRatePct: 25,
      behaviorFlags: { forcedAds: 50, payToWin: 0, crashes: 0, battery: 0, f2pFriendly: 0, offlineFriendly: 0 },
    });
    expect(analyzeReviews([], 4)).toMatchObject({ sampleSize: 0, recentAverageScore: null, scoreDrift: null, developerReplyRatePct: null });
  });

  it('hides whole names only', () => {
    expect(hideName('Dear Ana, the Banana level is fixed. Thanks, ANA!', 'Ana')).toBe('Dear A., the Banana level is fixed. Thanks, A.!');
    expect(hideName('Thanks (really)', 'x+*( Bo')).toBe('Thanks (really)');
  });
});

it('sorts permissions into plain groups', () => {
  const groups = groupPermissions([
    { permission: 'view Wi-Fi connections', type: 'Wi-Fi connection information' }, { permission: 'control vibration', type: 'Other' },
    { permission: 'take pictures and videos', type: 'Camera' }, { permission: 'full network access', type: 'Other' },
    { permission: 'full network access', type: 'Other' }, { permission: 'approximate location (network-based)', type: 'Location' },
    { permission: 'read the contents of your USB storage', type: 'Photos/Media/Files' },
  ]);
  expect(groups.map((g) => [g.id, g.permissions.length])).toEqual([['camera', 1], ['location', 1], ['storage', 1], ['network', 2], ['device', 1]]);
});

describe('related games', () => {
  const target = game({ rating: 4, hasAds: true, hasIap: true, iapRange: '$0.99 – $99.99', sizeMb: 200, price: 0 });
  it('only calls a game fairer when nothing about it is worse', () => {
    const ok = [game({ title: 'clean', rating: 4.5 }), game({ title: 'cheaper', rating: 4.2, hasAds: true, hasIap: true, iapRange: '$1.99' })];
    const not = [
      game({ rating: 4 }), game({ rating: 4.9, ratingCount: 5 }), game({ rating: 4.9, genre: 'WORD' }), game({ rating: null }),
      game({ rating: 4.8, hasAds: true, hasIap: true, iapRange: '$0.99 – $99.99' }), game({ rating: 4.8, hasIap: true, iapRange: '$199.99' }),
    ];
    expect(fairerGames(target, [target, ...ok, ...not]).map((g) => g.title).sort()).toEqual(['cheaper', 'clean']);
  });
  it('puts games with the same model first and stays in the genre', () => {
    const twin = game({ title: 'twin', hasAds: true, hasIap: true, iapRange: '$59.99' });
    expect(ecosystemGames(target, [game({ offline: true, multiplayer: true }), twin, game({ genre: 'WORD', hasAds: true })]).map((g) => g.title)).toEqual(['twin']);
  });
  it('compares only what is known, with three pills at most', () => {
    expect(comparisons(target, game({ rating: 4.3, sizeMb: 100, offline: true }))).toEqual(['★ +0.3 Higher', 'No Ads', 'No IAP']);
    expect(comparisons(target, { appId: 'a.b', title: '', developer: '', icon: '', rating: 3, price: 0, currency: 'USD' })).toEqual([]);
    const fast = { growthSource: 'tracked', growthRate7d: 40 } as const;
    expect(comparisons({ ...target, growthSource: 'demo' }, game({ ...fast, hasAds: true, hasIap: true, rating: 4 }))).not.toContain('Faster Growing');
    expect(comparisons({ ...target, growthSource: 'tracked' }, game({ ...fast, hasAds: true, hasIap: true, rating: 4 }))).toContain('Faster Growing');
  });
});

it('explains a game in badges', () => {
  const ids = (over: Parameters<typeof game>[0], detail?: Partial<GameDetail>) =>
    verdictsFor(game(over), (detail ?? null) as GameDetail | null, null, '2026-12-25').map((v) => v.id);
  expect(ids({ hasIap: true, hasAds: true, iapRange: '$99.99', updated: '2026-12-20', isBreakout: true })).toEqual(['breakout', 'liveops', 'heavy']);
  expect(ids({ updated: '2020-01-01' }, { dataSafety: { collected: [], shared: [], practices: ['Data is encrypted in transit'] } })).toEqual(['stale', 'noads', 'privacy']);
  expect(ids({}, { dataSafety: { collected: [], shared: [], practices: [] } })).toEqual(['noads']);
});
