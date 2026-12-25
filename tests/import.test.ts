import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it } from 'vitest';
import { importList, rowReader, splitLine, toMilestone } from '@/lib/library/import';
import { Library, PRIORITY } from '@/lib/library/library';
import { game } from './helpers';

const dir = mkdtempSync(path.join(tmpdir(), 'playquest-'));
const save = (name: string, data: string | Buffer) => {
  const file = path.join(dir, name);
  writeFileSync(file, data);
  return file;
};
const HEADER = 'store\tstore_id\tapp_name\tapp_category\tdeveloper_id\tprice\tad_supported\tin_app_purchases\ttotal_installs\ttotal_ratings\trating\tstore_last_updated\trelease_date\tappgoblin_updated_at';
const LIST = [
  HEADER,
  'Android\tcom.big.game\tBig Game\tgame_role_playing\tBig+Studio\t1.99\tTrue\tFalse\t12345.0\t77.0\t4.31\t2026-11-01\t2026-10-01\t2026-11-09',
  'Android\tcom.small.game\tSmall Game\tgame_word\t5700313\t0.0\tFalse\tTrue\t58.0\t\t\t2026-11-01\t\t2026-11-09',
  'Android\tcom.bank.app\tBank\tfinance\tBank\t0.0\tFalse\tFalse\t5000000\t1\t4\t2026-11-01\t2026-10-01\t2026-11-09',
  'iOS\t123456\tApple Game\tgames\t1\t0.0\tTrue\tFalse\t1\t1\t1\t2026-11-01\t2026-10-01\t2026-11-09',
  'broken line',
].join('\n');

let library: Library;
beforeEach(() => void (library = new Library(':memory:')));
const queue = () => Object.fromEntries(library.nextInQueue(100).map((q) => [q.appId, q.priority]));
const options = { name: 'test', withFacts: true };

it('takes over games, remembers other apps, and ignores the rest', async () => {
  const result = await importList(library, save('list.tsv', LIST), options);
  expect(result).toMatchObject({ rows: 5, games: 2, others: 1, finished: true, problem: null });
  expect(library.getGame('com.big.game')).toMatchObject({
    title: 'Big Game', developer: 'Big Studio', genre: 'ROLE_PLAYING', price: 1.99, hasAds: true, hasIap: false,
    installs: 10_000, ratingCount: 77, rating: 4.3, released: '2026-10-01', updated: '2026-11-01', listedOn: '2026-11-09',
  });
  expect(library.getGame('com.small.game')).toMatchObject({ developer: '', rating: null, installs: 50, released: null });
  expect(library.size()).toBe(2);
  expect(library.listedGames()).toBe(2);
  const q = queue();
  expect(q['com.big.game']!).toBeGreaterThan(PRIORITY.linked + 0.05);
  expect(q['com.small.game']!).toBeLessThan(PRIORITY.linked);
  expect(q['com.bank.app']).toBe(PRIORITY.other);
});

it('reads .gz and .xz files', async () => {
  await importList(library, save('list.tsv.gz', gzipSync(LIST)), options);
  expect(library.size()).toBe(2);
  const xz = '/Td6WFoAAATm1rRGAgAhARYAAAB0L+Wj4AGWAPldADmdCiLczAf2gUz74Xt3JcbUd3iELSEHKLq3I33KN5gUkhVzEtjRsbWslQduuLf/mqe2J2Drx9X/1JntFpihyum5lHUEZWZdZVSbF3JfG/DArNHb4sgx3OUI05PXUzerI+JMTq7KbvMKQqImbKDF1LrqrdqAWZjHm7pIzCYMttu/K8S2uomsUtRxcbdsL/MFBcnji7a+xxd8wKN+Y8mz0DuzBbH3KKU2uDRrcI+6YVbmUxIEOMyQfcj7qILcImZvD5jROtRCgAHM+1eQZSeBcbx9P/0Ny24aE8gPOWilj8ygQuTYpj7dGWUVXZR/nUinEM9juvRmV2lcbQAAAAAh6/B0dZz6kQABlQKXAwAACWfv1rHEZ/sCAAAAAARZWg==';
  await importList(library, save('list.tsv.xz', Buffer.from(xz, 'base64')), options);
  expect(library.getGame('com.xz.game')).toMatchObject({ title: 'Xz Game', developer: 'Xz Studio' });
});

it('never replaces what was read from the store, and refreshes older list entries', async () => {
  library.savePages([{ appId: 'com.big.game', game: game({ appId: 'com.big.game', title: 'Real title' }), links: [] }, { appId: 'com.small.game', game: null, links: [] }]);
  await importList(library, save('a.tsv', LIST), options);
  expect(library.getGame('com.big.game')!.title).toBe('Real title');
  expect(library.getGame('com.small.game')).toBeNull();
  expect(queue()).toEqual({ 'com.bank.app': PRIORITY.other });

  const list = (title: string, date: string) => `${HEADER}\nAndroid\tcom.other.game\t${title}\tgame_word\t\t0\tFalse\tFalse\t1\t1\t4\t\t\t${date}`;
  await importList(library, save('b.tsv', list('One', '2026-11-09')), options);
  await importList(library, save('c.tsv', list('Two', '2026-12-01')), options);
  expect(library.getGame('com.other.game')!.title).toBe('Two');
  await importList(library, save('old.tsv', list('Older', '2025-11-09')), options);
  expect(library.getGame('com.other.game')!.title).toBe('Two');
});

it('trusts the list over a guess or a link, but reads the random sample in full', async () => {
  library.enqueue([{ appId: 'com.bank.app', priority: 0.7 }]);
  await importList(library, save('d.tsv', LIST), options);
  library.enqueue([{ appId: 'com.bank.app', priority: 0.6 }]);
  expect(queue()['com.bank.app']).toBe(PRIORITY.other);
  library.enqueue([{ appId: 'com.bank.app', priority: PRIORITY.sample }], true);
  expect(queue()['com.bank.app']).toBe(PRIORITY.sample);
  await importList(library, save('e.tsv', LIST), options);
  expect(queue()['com.bank.app']).toBe(PRIORITY.sample);
});

it('replaces list facts once the page is read, or drops games that are gone', async () => {
  await importList(library, save('f.tsv', LIST), options);
  library.savePages([{ appId: 'com.big.game', game: game({ appId: 'com.big.game', title: 'Now' }), links: [] }, { appId: 'com.small.game', game: null, links: [] }]);
  expect([library.size(), library.listedGames(), library.getGame('com.big.game')!.title]).toEqual([1, 0, 'Now']);
});

it('only takes over ids for countries with other prices', async () => {
  await importList(library, save('g.tsv', LIST), { name: 'test', withFacts: false });
  expect(library.size()).toBe(0);
  expect(library.queueLength()).toBe(3);
});

describe('files that do not fit', () => {
  it.each([
    ['x.csv', 'a,b,c\n1,2,3', 'no columns'],
    ['y.tsv', `${HEADER}\niOS\t1\tA\tgames`, 'No Android games'],
    ['z.tsv.gz', 'not packed at all', ''],
    ['empty.tsv', '', 'No Android games'],
  ])('explains what is wrong with %s', async (name, content, message) => {
    const { problem, finished } = await importList(library, save(name, content), options);
    expect(finished).toBe(true);
    expect(problem).toBeTruthy();
    expect(problem).toContain(message);
  });
});

it('keeps names with unusual line separators in one piece', async () => {
  const row = `Android\tcom.odd.game\tOdd\u2028Name\u0085X\tgame_word\t\t0\tFalse\tFalse\t1\t1\t4\t\t\t2026-11-09`;
  const result = await importList(library, save('odd.tsv', `${HEADER}\r\n${row}\r\n`), options);
  expect(result).toMatchObject({ rows: 1, games: 1 });
  expect(library.getGame('com.odd.game')!.listedOn).toBe('2026-11-09');
});

it('handles quoted cells and other header names', () => {
  expect(splitLine('a,"b, ""c""",d', ',')).toEqual(['a', 'b, "c"', 'd']);
  expect(rowReader('App Name,App Id,Category')!('"X, Y",com.a.b,game_card')).toMatchObject({ appId: 'com.a.b', isGame: true, game: { title: 'X, Y' } });
  expect([0, 4, 5, 58, 12345, 999_999].map(toMilestone)).toEqual([0, 1, 5, 50, 10_000, 500_000]);
});
