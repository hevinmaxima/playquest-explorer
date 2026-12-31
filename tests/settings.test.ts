import { afterEach, describe, expect, it, vi } from 'vitest';
import { priceScaleOf } from '@/lib/filters';
import { toContentRating } from '@/lib/normalize';
import { isTrusted } from '@/lib/server/settings';
import { cleanSettings } from '@/lib/settings';

it('accepts only known settings', () => {
  const good = { country: 'in', collecting: true, speed: 'fast', dailyGb: 0 };
  expect(cleanSettings(good)).toEqual(good);
  expect(cleanSettings({ country: '../..', collecting: 'yes', speed: 99, dailyGb: 3, extra: true })).toEqual({});
  expect(cleanSettings(null)).toEqual({});
});

it.each([
  ['Everyone', 'Everyone'], ['Everyone 10+', 'Everyone 10+'], ['Teen', 'Teen'], ['Mature 17+', 'Mature 17+'],
  ['Adults only 18+', 'Mature 17+'], ['PEGI 3', 'Everyone'], ['PEGI 7', 'Everyone 10+'], ['PEGI 12', 'Teen'],
  ['PEGI 16', 'Mature 17+'], ['USK: All ages', 'Everyone'], ['USK: Ages 6+', 'Everyone'], ['USK: Ages 12+', 'Teen'],
  ['Rated for 3+', 'Everyone'], ['Rated 14+', 'Teen'], ['General', 'Everyone'], ['Parental Guidance', 'Everyone 10+'],
  ['Mature', 'Teen'], ['Restricted to 15+', 'Teen'], ['Restricted to 18+', 'Mature 17+'], ['19+', 'Mature 17+'], [undefined, 'Unrated'],
])('maps %s to %s', (raw, expected) => expect(toContentRating(raw)).toBe(expected));

describe('price slider', () => {
  it('keeps the dollar range', () => {
    expect(priceScaleOf([5], 'USD')).toMatchObject({ min: 0.99, max: 20, currency: 'USD' });
    expect(priceScaleOf([])).toMatchObject({ currency: 'USD' });
  });
  it('follows other currencies', () => {
    const s = priceScaleOf([40, 270, 390, 479, 595], 'INR');
    expect(s).toMatchObject({ max: 600, currency: 'INR' });
    expect(s.min).toBeGreaterThan(0);
    expect(s.min).toBeLessThanOrEqual(40);
  });
});

describe('protecting local settings', () => {
  afterEach(() => vi.unstubAllEnvs());
  const from = (headers: Record<string, string>) => isTrusted(new Request('http://localhost:3777/api/settings', { method: 'POST', headers }));

  it('allows only our own page on this computer', () => {
    vi.stubEnv('PLAYQUEST_LOCAL', '1');
    const host = 'localhost:3777';
    expect(from({ host, origin: 'http://localhost:3777', 'sec-fetch-site': 'same-origin' })).toBe(true);
    expect(from({ host })).toBe(true); // the launcher
    expect(from({ host, origin: 'https://evil.example' })).toBe(false);
    expect(from({ host, origin: 'http://localhost:9999' })).toBe(false);
    expect(from({ host, 'sec-fetch-site': 'cross-site' })).toBe(false);
    expect(from({ host: 'evil.example' })).toBe(false);
  });
  it('is off on a deployed site', () => {
    vi.stubEnv('PLAYQUEST_LOCAL', '');
    expect(from({ host: 'localhost:3777' })).toBe(false);
  });
});
