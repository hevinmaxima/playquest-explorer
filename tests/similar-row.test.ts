import { expect, it } from 'vitest';
import { parseSimilar } from '@/lib/normalize';

const entry = (id: string) => {
  const g: unknown[] = [];
  g[0] = [id, 7];
  g[1] = [null, 2, null, [null, null, `https://icon/${id}`]];
  g[3] = `Title, sideChannel ${id}`;
  g[4] = ['4.5', 4.51];
  g[8] = [null, [[4990000, 'USD']]];
  g[14] = 'Studio';
  return g;
};
const row = (url: string, ids: string[], wrap = false) => {
  const r: unknown[] = [];
  r[21] = [ids.map((id) => (wrap ? [entry(id)] : entry(id))), ['Any title', null, [null, null, null, null, [null, null, url]]]];
  return r;
};
const page = (rows: unknown[]) =>
  `<script>AF_initDataCallback({key: 'ds:1', hash: '1', data:[null], sideChannel: {}});</script>` +
  `<script>AF_initDataCallback({key: 'ds:8', hash: '2', data:${JSON.stringify([null, [null, rows]])}, sideChannel: {}});</script>`;

it('reads the similar games, not the ones by the same studio', () => {
  const html = page([row('/store/apps/dev?id=1', ['com.own.one']), row('/store/apps/collection/cluster?gsr=x', ['com.other.a', 'com.other.b'])]);
  expect(parseSimilar(html)).toEqual(['com.other.a', 'com.other.b'].map((id) => ({
    appId: id, title: `Title, sideChannel ${id}`, icon: `https://icon/${id}`, developer: 'Studio', score: 4.51, price: 4.99, currency: 'USD',
  })));
  expect(parseSimilar(page([row('/store/apps/collection/cluster?gsr=x', ['com.other.a'], true)]))).toHaveLength(1);
});

it('finds nothing when a page has no such row', () => {
  expect(parseSimilar(page([row('/store/apps/developer?id=X', ['com.own.one'])]))).toEqual([]);
  expect(parseSimilar('<html></html>')).toEqual([]);
});
