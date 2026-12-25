import { describe, expect, it } from 'vitest';
import {
  activeChips,
  DEFAULT_FILTERS,
  filterGames,
  genreCounts,
  matches,
  sortGames,
  suggestRelaxations,
  type Filters,
} from '@/lib/filters';
import { isPresetActive, PRESETS, togglePreset } from '@/lib/presets';
import type { Game } from '@/lib/types';
import { ctx, game } from './helpers';

const test = (g: Partial<Game>, f: Partial<Filters>, c = ctx) => matches(game(g), { ...DEFAULT_FILTERS, ...f }, c);

describe('combining filters', () => {
  it('uses OR within a filter and AND between filters', () => {
    const f: Partial<Filters> = { genres: ['ROLE_PLAYING', 'STRATEGY'], ratingMin: 4.5, offline: true };
    expect(test({ genre: 'ROLE_PLAYING', offline: true }, f)).toBe(true);
    expect(test({ genre: 'STRATEGY', offline: true }, f)).toBe(true);
    expect(test({ genre: 'PUZZLE', offline: true }, f)).toBe(false);
    expect(test({ genre: 'STRATEGY', offline: false }, f)).toBe(false);
    expect(test({ genre: 'STRATEGY', offline: true, rating: 4.4 }, f)).toBe(false);
  });

  it('matches everything by default, including incomplete listings', () => {
    expect(test({ rating: null, released: null, updated: null, sizeMb: null, contentRating: 'Unrated' }, {})).toBe(true);
  });
});

describe('individual filters', () => {
  it('searches title, developer and tags, ignoring accents, case and word order', () => {
    const g = { title: 'Pokémon GO', developer: 'Niantic', tags: ['Walking'] };
    for (const q of ['pokemon', 'NIANTIC', 'walk', 'go pokemon']) expect(test(g, { q })).toBe(true);
    expect(test(g, { q: 'pokemon chess' })).toBe(false);
  });

  it('includes both ends of the rating range and hides unrated games once active', () => {
    expect(test({ rating: 4 }, { ratingMin: 4 })).toBe(true);
    expect(test({ rating: 4 }, { ratingMax: 4 })).toBe(true);
    expect(test({ rating: 4.1 }, { ratingMax: 4 })).toBe(false);
    expect(test({ rating: null }, { ratingMin: 1.1 })).toBe(false);
  });

  it('puts boundary counts in exactly one tier', () => {
    expect(test({ ratingCount: 1000 }, { ratingTiers: ['lt1k'] })).toBe(false);
    expect(test({ ratingCount: 1000 }, { ratingTiers: ['1k'] })).toBe(true);
    expect(test({ ratingCount: 5e6 }, { ratingTiers: ['lt1k', '1m'] })).toBe(true);
  });

  it('limits installs at both ends', () => {
    expect(test({ installs: 1e6 }, { installsMin: 1e6, installsMax: 1e6 })).toBe(true);
    expect(test({ installs: 5e6 }, { installsMax: 1e6 })).toBe(false);
    expect(test({ installs: 5e5 }, { installsMin: 1e6 })).toBe(false);
  });

  it('handles price type, cap and sales', () => {
    expect(test({ price: 0 }, { priceType: 'paid' })).toBe(false);
    expect(test({ price: 4.99 }, { priceType: 'free' })).toBe(false);
    expect(test({ price: 4.99 }, { priceType: 'paid', maxPrice: 4.99 })).toBe(true);
    expect(test({ price: 5.99 }, { priceType: 'paid', maxPrice: 4.99 })).toBe(false);
    expect(test({ price: 1 }, { priceType: 'sale' })).toBe(false);
    expect(test({ price: 1, originalPrice: 5 }, { priceType: 'sale' })).toBe(true);
  });

  it.each([
    ['noAds', { hasAds: true }, { hasAds: false }],
    ['noIap', { hasIap: true }, { hasIap: false }],
    ['playPass', { playPass: false }, { playPass: true }],
    ['offline', { offline: false }, { offline: true }],
    ['multiplayer', { multiplayer: false }, { multiplayer: true }],
    ['controller', { controller: false }, { controller: true }],
    ['editorsChoice', { editorsChoice: false }, { editorsChoice: true }],
  ] as const)('applies the %s toggle', (key, excluded, included) => {
    expect(test(excluded, { [key]: true })).toBe(false);
    expect(test(included, { [key]: true })).toBe(true);
  });

  it('shows only bookmarked games when asked', () => {
    const c = { ...ctx, saved: new Set(['com.a.b']) };
    expect(test({ appId: 'com.a.b' }, { savedOnly: true }, c)).toBe(true);
    expect(test({ appId: 'com.a.c' }, { savedOnly: true }, c)).toBe(false);
  });

  it('measures dates from the catalog date, not from today', () => {
    expect(test({ released: '2026-12-01' }, { released: '30d' })).toBe(true);
    expect(test({ released: '2026-11-01' }, { released: '30d' })).toBe(false);
    expect(test({ released: '2023-01-01' }, { released: 'classic' })).toBe(true);
    expect(test({ released: '2024-06-01' }, { released: 'classic' })).toBe(false);
    expect(test({ released: null }, { released: 'classic' })).toBe(false);
    expect(test({ updated: '2026-07-10' }, { updated: '6m' })).toBe(true);
    expect(test({ updated: '2025-06-01' }, { updated: '1y' })).toBe(false);
  });

  it('filters by size tier and cap, leaving out unknown sizes', () => {
    expect(test({ sizeMb: 100 }, { sizes: ['s'] })).toBe(false);
    expect(test({ sizeMb: 100 }, { sizes: ['m'] })).toBe(true);
    expect(test({ sizeMb: 149 }, { maxSize: 150 })).toBe(true);
    expect(test({ sizeMb: 150 }, { maxSize: 150 })).toBe(false);
    expect(test({ sizeMb: null }, { sizes: ['s', 'm', 'l', 'xl'] })).toBe(false);
  });
});

describe('growth and monetization filters', () => {
  it('includes the lower limit', () => {
    expect(test({ installsGained7d: 50_000 }, { gain: '50k' })).toBe(true);
    expect(test({ installsGained7d: 49_999 }, { gain: '50k' })).toBe(false);
    expect(test({ growthRate7d: 100 }, { surge: '100' })).toBe(true);
    expect(test({ growthRate7d: 99.9 }, { surge: '100' })).toBe(false);
  });
  it('finds viral releases by date and speed', () => {
    expect(test({ released: '2026-12-01', launchVelocity: 5000 }, { viral: true })).toBe(true);
    expect(test({ released: '2026-12-01', launchVelocity: 4999 }, { viral: true })).toBe(false);
    expect(test({ released: '2026-10-01', launchVelocity: 1e6 }, { viral: true })).toBe(false);
    expect(test({ released: '2026-12-01', launchVelocity: null }, { viral: true })).toBe(false);
    expect(test({ released: '2026-12-01', launchVelocity: 5000 }, { breakout: true })).toBe(true);
  });
  it('combines tiers with OR', () => {
    const tiers = ['Completely Free', 'Ad-Supported Free'] as const;
    expect(test({}, { tiers: [...tiers] })).toBe(true);
    expect(test({ hasAds: true }, { tiers: [...tiers] })).toBe(true);
    expect(test({ hasAds: true, hasIap: true }, { tiers: [...tiers] })).toBe(false);
  });
  it('sorts growth, climbers and tiers, with unknown values last', () => {
    const titles = (list: Game[], sort: Parameters<typeof sortGames>[1]) => sortGames(list, sort, '', ctx.asOf).map((g) => g.title);
    expect(titles([game({ title: 'a' }), game({ title: 'b', rankChange7d: -5 }), game({ title: 'c', rankChange7d: 9 })], 'climbers')).toEqual(['c', 'b', 'a']);
    expect(titles([game({ title: 'old', launchVelocity: 1e6 }), game({ title: 'new', launchVelocity: 6000, released: '2026-12-20' })], 'viral')).toEqual(['new', 'old']);
    expect(titles([game({ title: 'heavy', hasIap: true, iapRange: '$99.99' }), game({ title: 'free' })], 'tier')).toEqual(['free', 'heavy']);
  });
});

describe('sorting', () => {
  const titles = (games: Game[]) => games.map((g) => g.title);

  it('does not let a handful of ratings win "Highest Rated"', () => {
    const list = [game({ title: 'tiny', rating: 5, ratingCount: 8 }), game({ title: 'proven', rating: 4.8, ratingCount: 1e6 })];
    expect(titles(sortGames(list, 'rating'))).toEqual(['proven', 'tiny']);
  });

  it('puts gems before hits', () => {
    const list = [
      game({ title: 'hit', rating: 4.9, installs: 1e8, ratingCount: 1e6 }),
      game({ title: 'gem', rating: 4.5, installs: 1e5 }),
      game({ title: 'weak', rating: 4.0, installs: 1e5 }),
    ];
    expect(titles(sortGames(list, 'gems'))[0]).toBe('gem');
  });

  it('keeps games without a release date last', () => {
    const list = [game({ title: 'unknown', released: null }), game({ title: 'old', released: '2011-01-01' })];
    expect(titles(sortGames(list, 'newest'))).toEqual(['old', 'unknown']);
  });

  it('ranks title matches above more popular tag matches', () => {
    const list = [game({ title: 'Big Hit', tags: ['Chess'], installs: 1e9 }), game({ title: 'Chess', installs: 1e4 })];
    expect(titles(sortGames(list, 'relevance', 'chess'))[0]).toBe('Chess');
  });

  it('does not reorder the input', () => {
    const list = [game({ price: 5 }), game({ price: 0 })];
    const copy = [...list];
    sortGames(list, 'price');
    expect(list).toEqual(copy);
  });
});

describe('chips, counts and suggestions', () => {
  it('returns to the defaults once every chip is dismissed', () => {
    let f: Filters = {
      ...DEFAULT_FILTERS, q: 'x', developer: 'Y', genres: ['ACTION', 'WORD'], ratingMin: 4, ratingTiers: ['1k', '1m'],
      installsMin: 1e4, installsMax: 1e6, priceType: 'paid', maxPrice: 5, noAds: true, noIap: true, playPass: true,
      offline: true, multiplayer: true, controller: true, editorsChoice: true, savedOnly: true, released: '1y',
      updated: '30d', sizes: ['s', 'xl'], maxSize: 150, contentRatings: ['Everyone', 'Teen'],
      viral: true, breakout: true, gain: '50k', surge: '25', tiers: ['Completely Free', 'Hybrid (Ads + IAP)'],
    };
    for (let i = 0; i < 50 && activeChips(f).length; i++) f = { ...f, ...activeChips(f)[0]!.clear };
    expect(f).toEqual(DEFAULT_FILTERS);
  });

  it('counts genres without the genre filter itself', () => {
    const list = [game({ genre: 'WORD' }), game({ genre: 'CARD' }), game({ genre: 'CARD', offline: true })];
    const counts = genreCounts(list, { ...DEFAULT_FILTERS, genres: ['WORD'] }, ctx);
    expect([counts.WORD, counts.CARD]).toEqual([1, 2]);
  });

  it('only suggests changes that work, with the right count', () => {
    const list = [game({ rating: 4.6, hasAds: true }), game({ rating: 4.2, hasAds: false })];
    const f = { ...DEFAULT_FILTERS, ratingMin: 4.5, noAds: true };
    expect(filterGames(list, f, ctx)).toHaveLength(0);
    const suggestions = suggestRelaxations(f, 'USD', (next) => {
      const found = filterGames(list, next, ctx);
      return { count: found.length, bestRating: Math.max(0, ...found.map((g) => g.rating ?? 0)) };
    });
    expect(suggestions.map((s) => s.label)).toContain('Lower minimum rating to 4.2');
    expect(suggestions.map((s) => s.label)).toContain('Clear “No Ads”');
    for (const s of suggestions) expect(filterGames(list, { ...f, ...s.patch }, ctx)).toHaveLength(s.count);
  });
});

describe('presets', () => {
  it('turns on, keeps other filters, and turns off again', () => {
    for (const p of PRESETS) {
      const start: Filters = { ...DEFAULT_FILTERS, genres: ['CARD'] };
      const on = { ...start, ...togglePreset(p, start) };
      expect(isPresetActive(p, on)).toBe(true);
      expect({ ...on, ...togglePreset(p, on) }).toEqual(start);
    }
  });
});
