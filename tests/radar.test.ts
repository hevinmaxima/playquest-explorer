import { describe, expect, it } from 'vitest';
import { completeGame } from '@/lib/growth';
import { Library } from '@/lib/library/library';
import { marketOf, radarOf } from '@/lib/radar';
import type { Game } from '@/lib/types';
import { game } from './helpers';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-31T10:00:00Z');
const daysAgo = (n: number) => new Date(NOW - n * DAY).toISOString().slice(0, 10);

function filled() {
  const library = new Library(':memory:');
  const put = (appId: string, installs: number, readDaysAgo: number, over: Partial<Game>) => {
    const at = NOW - readDaysAgo * DAY;
    library.savePages([{ appId, game: completeGame(game({ appId, ...over }), installs, new Date(at).toISOString()), links: [] }], at);
  };
  // 100,000 at launch and quiet since: measured growth must win over the average since release.
  put('com.faded', 100_000, 7, { released: daysAgo(20) });
  put('com.rising', 1000, 14, { released: daysAgo(25) });
  put('com.rising', 3000, 7, { released: daysAgo(25) });
  put('com.brandnew', 5000, 0, { released: daysAgo(5), genre: 'WORD' });
  put('com.rising', 13_000, 0, { released: daysAgo(25) });
  put('com.faded', 100_700, 0, { released: daysAgo(20) });
  put('com.older', 90_000, 0, { released: daysAgo(80) });
  put('com.classic', 9e8, 0, { released: '2015-01-01' });
  return library;
}

describe('Fresh Radar', () => {
  it('lists only new games, by downloads a day', () => {
    const library = filled();
    const { rows, total } = library.radar({ days: 30, genre: null });
    expect(total).toBe(3);
    expect(rows.map((r) => [r.appId, r.acceleration])).toEqual([['com.rising', 5], ['com.brandnew', null], ['com.faded', null]]);
    expect(library.radar({ days: 90, genre: null }).rows).toHaveLength(4);
    expect(library.radar({ days: 7, genre: null }).rows.map((r) => r.appId)).toEqual(['com.brandnew']);
    expect(library.radar({ days: 90, genre: 'WORD' }).rows.map((r) => r.appId)).toEqual(['com.brandnew']);
  });

  it('gives the same answer from memory', () => {
    const library = filled();
    const all = ['com.faded', 'com.rising', 'com.brandnew', 'com.older', 'com.classic'].map((id) => library.getGame(id)!);
    for (const days of [7, 30, 90] as const)
      for (const genre of [null, 'WORD', 'PUZZLE'] as const)
        expect(radarOf(all, { days, genre }, library.asOf(), (id) => library.history(id))).toEqual(library.radar({ days, genre }));
  });
});

describe('estimates', () => {
  it('scales the sample up, with a range, and leaves out thin genres', () => {
    const rows = marketOf([{ genre: 'WORD', games: 14, reached: 9 }, { genre: 'PUZZLE', games: 36, reached: 9 }], 100);
    expect(rows).toEqual([
      { genre: null, sampled: 50, perMonth: [expect.closeTo(1195, 0), expect.closeTo(2138, 0)], reach: 0.36 },
      { genre: 'PUZZLE', sampled: 36, perMonth: [800, 1600], reach: 0.25 },
    ]);
    expect(marketOf([], 100)).toEqual([]);
  });

  it('waits for the whole sample, and leaves out games that are too new or too old', () => {
    const library = new Library(':memory:');
    const ids = Array.from({ length: 24 }, (_, i) => `com.s${i}`);
    library.enqueue(ids.map((appId) => ({ appId, priority: 2 })), true);
    library.setMeta('sample', { files: 10, of: 1000, at: NOW });
    const page = (appId: string, i: number) => ({ appId, game: game({ appId, released: daysAgo(i < 20 ? 50 : i < 22 ? 5 : 300), installs: i < 5 ? 1000 : 10 }), links: [] });
    library.savePages(ids.slice(1).map((id, i) => page(id, i + 1)), NOW);
    expect(library.radar({ days: 30, genre: null }).market).toBeNull();
    library.savePages([page(ids[0]!, 0)], NOW);
    expect(library.radar({ days: 30, genre: null }).market!.rows[0]).toMatchObject({ genre: null, sampled: 20, reach: 0.25 });
  });
});
