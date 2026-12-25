import { expect, it } from 'vitest';
import { addDay, historyOf, parseSnapshots, stringifySnapshots, type Snapshots } from '@/lib/snapshots';

const empty: Snapshots = { country: 'us', days: [] };

it('keeps 30 days, replaces a second run on the same day, and survives a round trip', () => {
  let s = empty;
  for (let i = 0; i < 40; i++) s = addDay(s, new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10), { 'com.a': [100 + i, 5, 4.5, null] });
  expect(s.days).toHaveLength(30);
  expect(s.days[0]!.date).toBe('2026-11-11');
  s = addDay(s, '2026-12-10', { 'com.a': [999, 5, null, 3], 'com.b': [1, 0, null, null] });
  expect(s.days).toHaveLength(30);
  expect(historyOf(s, 'com.a').at(-1)).toEqual({ date: '2026-12-10', installs: 999, ratings: 5, rating: null, rank: 3 });
  expect(historyOf(s, 'com.b')).toHaveLength(1);
  expect(historyOf(s, 'constructor')).toEqual([]);
  expect(parseSnapshots(stringifySnapshots(s))).toEqual(s);
  expect(stringifySnapshots(s).split('\n')).toHaveLength(33);
  expect(() => parseSnapshots('[]')).toThrow();
});
