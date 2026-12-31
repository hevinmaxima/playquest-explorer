import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS } from '@/lib/filters';
import { DEFAULT_STATE, parseState, serializeState, type ExplorerState } from '@/lib/url-state';

const parse = (s: string) => parseState(new URLSearchParams(s));

describe('URL state', () => {
  it('leaves the URL clean by default', () => {
    expect(serializeState(DEFAULT_STATE)).toBe('');
    expect(parse('')).toEqual(DEFAULT_STATE);
  });

  it('survives a round trip with everything set', () => {
    const state: ExplorerState = {
      filters: {
        ...DEFAULT_FILTERS, q: 'a & b, c', developer: 'Tom & Co, Ltd.', genres: ['CARD', 'ROLE_PLAYING'], ratingMin: 3.5,
        ratingMax: 4.8, ratingTiers: ['lt1k', '1m'], installsMin: 1e4, installsMax: 1e9, priceType: 'paid', maxPrice: 4.99,
        noAds: true, noIap: true, playPass: true, offline: true, multiplayer: true, controller: true, editorsChoice: true,
        savedOnly: true, released: 'classic', updated: '6m', sizes: ['s', 'xl'], maxSize: 150,
        contentRatings: ['Everyone 10+', 'Mature 17+'], viral: true, breakout: true, gain: '100k', surge: '50',
        tiers: ['Premium One-Time', 'Heavy Live-Ops / High IAP Ceiling'],
        hype: true, unhappy: true, rising: true, retention: true, style: 'Hack & Slash',
      },
      sort: 'climbers',
      view: 'table',
    };
    expect(parse(serializeState(state))).toEqual(state);
  });

  it('ignores junk', () => {
    expect(parse('genre=nope&rmin=99&rmax=abc&imin=123&price=x&sort=x&view=x&rel=x&smax=-1&cr=z&noads=yes&gain=7&surge=x&tier=nope&viral=2&style=nope&hype=x')).toEqual(DEFAULT_STATE);
  });

  it('repairs reversed ranges', () => {
    const { filters } = parse('rmin=4.5&rmax=3&imin=1000000&imax=10000');
    expect([filters.ratingMin, filters.ratingMax, filters.installsMin, filters.installsMax]).toEqual([3, 4.5, 1e4, 1e6]);
  });
});
