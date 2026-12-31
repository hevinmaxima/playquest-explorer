import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { demoHistory, withDemoGrowth } from '@/lib/demo';
import { gameplayDNAOf } from '@/lib/dna';
import { accelerationOf, completeGame, firstReading, growthOf, isBreakout, LIBRARY_WINDOW, isViralRelease, restoreGame, type GameFacts } from '@/lib/growth';
import { ceilingInDollars, iapCeiling, monetizationTierOf } from '@/lib/monetization';
import { MONETIZATION_TIERS, type Game, type HistoryPoint } from '@/lib/types';
import { game } from './helpers';

const point = (date: string, installs: number, over: Partial<HistoryPoint> = {}): HistoryPoint => ({ date, installs, ratings: 0, rating: 4, rank: null, ...over });

describe('growth', () => {
  it('has nothing to compare on the first day, but knows the launch velocity', () => {
    const g = growthOf([point('2026-12-25', 60_000)], '2026-12-15', 'tracked');
    expect(g).toMatchObject({ growthWindowDays: 0, installsGained7d: 0, growthRate7d: 0, daysSinceRelease: 10, launchVelocity: 6000, isBreakout: true });
  });

  it('projects a week from a shorter window', () => {
    const g = growthOf([point('2026-12-23', 100_000, { ratings: 100 }), point('2026-12-25', 104_000, { ratings: 110 })], '2020-01-01', 'tracked');
    expect(g).toMatchObject({ growthWindowDays: 2, installsGained7d: 14_000, installsPerDayAvg: 2000, growthRate7d: 14, ratingsGained7d: 35, isBreakout: false });
  });

  it('compares with 7 days ago, ignoring older points', () => {
    const g = growthOf([point('2026-12-01', 1), point('2026-12-18', 100_000, { rank: 50 }), point('2026-12-25', 168_400, { rank: 8 })], '2020-01-01', 'tracked');
    expect(g).toMatchObject({ growthWindowDays: 7, installsGained7d: 68_400, growthRate7d: 68.4, rankChange7d: 42, isBreakout: true, growthAsOf: '2026-12-25' });
  });

  it('copes with a corrected counter, a zero start and a missing rank', () => {
    expect(growthOf([point('2026-12-18', 500), point('2026-12-25', 400)], null, 'tracked')).toMatchObject({ installsGained7d: 0, growthRate7d: 0, launchVelocity: null });
    expect(growthOf([point('2026-12-18', 0), point('2026-12-25', 400, { rank: 3 })], null, 'tracked')).toMatchObject({ growthRate7d: 0, rankChange7d: null });
  });

  it('compares uneven readings with the one closest to a week earlier', () => {
    const history = [point('2026-12-01', 1000), point('2026-12-07', 2000), point('2026-12-15', 6000)];
    expect(growthOf(history, '2026-11-20', 'tracked', LIBRARY_WINDOW)).toMatchObject({ growthSource: 'tracked', growthWindowDays: 8, installsGained7d: 3500, installsPerDayAvg: 500 });
    expect(growthOf([point('2026-12-01', 0), point('2026-12-05', 400), point('2026-12-11', 1000)], null, 'tracked', LIBRARY_WINDOW)).toMatchObject({ growthWindowDays: 6 });
  });

  it('says that growth is not known when readings are too close together or too far apart', () => {
    for (const before of ['2026-12-23', '2026-12-05'])
      expect(growthOf([point(before, 100), point('2026-12-25', 9000)], '2026-11-25', 'tracked', LIBRARY_WINDOW)).toMatchObject({ growthSource: 'none', growthWindowDays: 0, installsGained7d: 0, realInstalls: 9000, launchVelocity: 300 });
  });

  it('knows whether a game is speeding up', () => {
    expect(accelerationOf([point('2026-12-01', 0), point('2026-12-08', 1000), point('2026-12-15', 3400)])).toBe(2.4);
    expect(accelerationOf([point('2026-12-08', 1000), point('2026-12-15', 3400)])).toBeNull();
    expect(accelerationOf([point('2026-12-01', 1000), point('2026-12-08', 1000), point('2026-12-15', 3400)])).toBeNull();
    expect(accelerationOf([])).toBeNull();
  });

  it('divides by one day at least on release day', () => {
    expect(firstReading(9000, '2026-12-25', '2026-12-25T10:00:00Z').launchVelocity).toBe(9000);
  });

  it('needs both a high rate and real volume for a breakout', () => {
    const old = { released: '2020-01-01', launchVelocity: 9e9 };
    expect(isBreakout({ ...old, growthRate7d: 25, installsGained7d: 25_000 }, '2026-12-25')).toBe(true);
    expect(isBreakout({ ...old, growthRate7d: 300, installsGained7d: 24_999 }, '2026-12-25')).toBe(false);
    expect(isBreakout({ ...old, growthRate7d: 24.9, installsGained7d: 9e6 }, '2026-12-25')).toBe(false);
  });

  it('stops calling a game a viral release once it is a month old', () => {
    const g = { released: '2026-12-01', launchVelocity: 5000 };
    expect(isViralRelease(g, '2026-12-25')).toBe(true);
    expect(isViralRelease(g, '2027-01-05')).toBe(false);
    expect(restoreGame(game({ ...g, isBreakout: true }), '2027-01-05')).toMatchObject({ isBreakout: false, daysSinceRelease: 35 });
  });

  it('completes games saved by an older version', () => {
    const old = game({ hasAds: true, tags: ['Roguelike'] }) as Partial<Game>;
    for (const key of ['growthSource', 'realInstalls', 'monetizationTier', 'gameplayDNA', 'launchVelocity'] as const) delete old[key];
    expect(restoreGame(old as GameFacts, '2026-12-25')).toMatchObject({ growthSource: 'none', realInstalls: null, monetizationTier: 'Ad-Supported Free', gameplayDNA: ['Roguelike'] });
  });
});

describe('monetization', () => {
  const tier = (over: Partial<Game>) => monetizationTierOf(game(over));
  it('recognises every tier', () => {
    expect([
      tier({}), tier({ price: 4.99 }), tier({ hasAds: true }), tier({ hasIap: true, iapRange: '$0.99 – $9.99' }),
      tier({ hasAds: true, hasIap: true, iapRange: '$2.99' }), tier({ hasIap: true, iapRange: '$0.99 – $99.99' }),
    ]).toEqual([...MONETIZATION_TIERS]);
  });
  it('treats $49.99 like $50, and an unknown range as light', () => {
    expect(tier({ hasIap: true, iapRange: '$0.99 – $49.99' })).toBe('Heavy Live-Ops / High IAP Ceiling');
    expect(tier({ hasIap: true })).toBe('Free with Light IAP');
  });
  it('reads other currencies', () => {
    expect(iapCeiling('₹29.00 – ₹26,900.00')).toBe(26_900);
    expect(tier({ hasIap: true, currency: 'INR', iapRange: '₹29.00 – ₹26,900.00' })).toBe('Heavy Live-Ops / High IAP Ceiling');
    expect(tier({ hasIap: true, currency: 'INR', iapRange: '₹29.00 – ₹449.00' })).toBe('Free with Light IAP');
    expect(ceilingInDollars(game({ hasIap: true }))).toBeNull();
  });
});

describe('gameplay DNA', () => {
  it('combines tags, wording and checked features', () => {
    expect(gameplayDNAOf(game({ tags: ['Card battler', 'Tactics'], offline: true, summary: 'A roguelike adventure' }))).toEqual(['Roguelike', 'Deckbuilder', 'Turn-Based', 'Offline']);
    expect(gameplayDNAOf(game({ offline: true }), 'A long campaign.')).toEqual(['Offline Campaign']);
    expect(gameplayDNAOf(game({ tags: ['Competitive multiplayer'], multiplayer: true }))).toEqual(['PvP']);
  });
});

describe('demo growth', () => {
  const { asOf, games } = JSON.parse(readFileSync('data/catalog.json', 'utf8')) as { asOf: string; games: GameFacts[] };
  const demo = games.map((g) => withDemoGrowth(completeGame(g, null, asOf), asOf));

  it('is repeatable, marked as demo, and agrees with its own history', () => {
    for (const g of demo.slice(0, 500)) {
      const history = demoHistory(g, g.growthAsOf!);
      expect(growthOf(history, g.released, 'demo')).toMatchObject({ installsGained7d: g.installsGained7d, realInstalls: g.realInstalls, rankChange7d: g.rankChange7d });
      expect(g.growthSource).toBe('demo');
      expect(history.length).toBeLessThanOrEqual(30);
      for (let i = 1; i < history.length; i++) expect(history[i]!.installs).toBeGreaterThanOrEqual(history[i - 1]!.installs);
    }
  });

  it('stays inside the download tier and leaves most games calm', () => {
    for (const g of demo) expect(g.realInstalls!).toBeGreaterThanOrEqual(g.installs);
    const hot = demo.filter((g) => g.isBreakout).length / demo.length;
    expect(hot).toBeGreaterThan(0.005);
    expect(hot).toBeLessThan(0.06);
  });
});
