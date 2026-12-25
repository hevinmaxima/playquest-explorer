import { expect, it } from 'vitest';
import { axisTicks, dailyPoints, ratingRange } from '@/lib/chart';

const at = (date: string, installs: number) => ({ date, installs, ratings: 0, rating: 4, rank: null });

it('turns totals into daily gains, spreading a gap over its days', () => {
  const h = [at('2026-12-01', 100), at('2026-12-02', 150), at('2026-12-05', 450), at('2026-12-06', 440)];
  expect(dailyPoints(h, 30).map((p) => p.gained)).toEqual([50, 100, 0]);
  expect(dailyPoints(h, 2).map((p) => p.date)).toEqual(['2026-12-05', '2026-12-06']);
  expect(dailyPoints(h.slice(0, 1), 7)).toEqual([]);
});

it('chooses round axis values that cover the data', () => {
  expect(axisTicks(0)).toEqual([0, 1]);
  expect(axisTicks(1)).toEqual([0, 1]);
  expect(axisTicks(84_000)).toEqual([0, 50_000, 100_000]);
  for (const n of [3, 17, 999, 123_456, 9e8]) expect(axisTicks(n).at(-1)!).toBeGreaterThanOrEqual(n);
});

it('keeps small rating changes small', () => {
  expect(ratingRange([4.5, 4.6])).toEqual([4, 5]);
  expect(ratingRange([5, 5])).toEqual([4, 5]);
  expect(ratingRange([1, 1])).toEqual([1, 2]);
});
