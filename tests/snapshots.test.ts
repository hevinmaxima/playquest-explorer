import { expect, it } from 'vitest';
import { addDay, byMonth, historyOf, joinMonths, parseSnapshots, stringifySnapshots, type Snapshots } from '@/lib/snapshots';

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

it('splits the history into months and puts it back together', () => {
  let s = empty;
  for (let i = 0; i < 40; i++) s = addDay(s, new Date(Date.UTC(2026, 10, 20 + i)).toISOString().slice(0, 10), { 'com.a': [i, 0, null, null] }, 70);
  expect(s.days).toHaveLength(40);
  const months = byMonth(s);
  expect([...months.keys()]).toEqual(['2026-11', '2026-12']);
  expect(months.get('2026-11')!.days).toHaveLength(11);
  expect(joinMonths([...months.values()].reverse(), 'us')).toEqual(s);
  // Another country's numbers are never mixed in.
  expect(joinMonths([...months.values(), { country: 'in', days: [{ date: '2026-12-30', games: {} }] }], 'us')).toEqual(s);
  expect(joinMonths([], 'us')).toBeNull();
});
