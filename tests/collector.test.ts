import { expect, it, vi } from 'vitest';
import { Collector, type CollectorStatus, type PageSource } from '@/lib/library/collector';
import { train } from '@/lib/library/guess';
import { Library } from '@/lib/library/library';
import { parseSitemap } from '@/lib/sitemap';
import { game } from './helpers';

/** A pretend store: 300 linked games, 60 games nobody links to, and 400 other apps. */
const linked = Array.from({ length: 300 }, (_, i) => `com.studio.puzzlegame${i}`);
const hidden = Array.from({ length: 60 }, (_, i) => `com.indie.zombiegame${i}`);
const apps = Array.from({ length: 400 }, (_, i) => `com.bank.mobile${i}`);
const everything = [...linked, ...hidden, ...apps];
const files = Array.from({ length: 76 }, (_, i) => everything.filter((_, k) => k % 76 === i));

function store(over: Partial<Pick<PageSource, 'sitemapIndex'>> = {}) {
  const page: PageSource['page'] = async (appId) => {
    const i = linked.indexOf(appId);
    const isGame = i >= 0 || hidden.includes(appId);
    return { game: isGame ? game({ appId }) : null, links: i >= 0 ? [linked[(i * 2 + 1) % 300]!, linked[(i * 2 + 2) % 300]!] : [] };
  };
  return {
    page: vi.fn(page),
    sitemapIndex: vi.fn(async () => files.map((_, i) => String(i))),
    sitemapFile: vi.fn(async (url: string) => files[Number(url)]!),
    isBusy: (e: unknown) => (e as { status?: number }).status === 429,
    ...over,
  };
}
const start = () => {
  const library = new Library(':memory:');
  library.enqueue([{ appId: linked[0]!, priority: 0.95 }]);
  return library;
};
const options = { parallel: 4, sampleFiles: 8, sleep: async () => {} };
const never = new AbortController().signal;

it('finds every game in the store, reading each page once', async () => {
  const library = start();
  const source = store();
  const seen: CollectorStatus[] = [];
  await new Collector(library, source, { ...options, onStatus: (s) => seen.push(s) }).run(never);
  expect(library.size()).toBe(360);
  expect(source.page).toHaveBeenCalledTimes(everything.length);
  expect(seen.at(-1)).toMatchObject({ phase: 'done', queue: 0, files: 76, added: 360 });
  // 8 of 76 files were sampled; the estimate should land near the true 360.
  const estimate = library.estimate(library.sampledGames(), 0)!;
  expect(estimate).toBeGreaterThan(300);
  expect(estimate).toBeLessThan(420);
});

it('continues where it stopped', async () => {
  const library = start();
  const stop = new AbortController();
  const source = store();
  const page = source.page.getMockImplementation()!;
  source.page.mockImplementation(async (id) => {
    if (source.page.mock.calls.length === 200) stop.abort();
    return page(id);
  });
  await new Collector(library, source, options).run(stop.signal);
  const first = source.page.mock.calls.length;
  expect(first).toBeLessThan(220);
  const again = store();
  await new Collector(library, again, options).run(never);
  expect(library.size()).toBe(360);
  expect(first + again.page.mock.calls.length).toBe(everything.length);
});

it('takes longer and longer breaks when Google asks, without losing a page', async () => {
  let clock = 1_000_000;
  const breaks: number[] = [];
  let refusals = 5;
  const library = start();
  const source = store();
  const page = source.page.getMockImplementation()!;
  source.page.mockImplementation(async (id) => {
    if (source.page.mock.calls.length > 50 && refusals-- > 0) throw Object.assign(new Error('slow down'), { status: 429 });
    return page(id);
  });
  await new Collector(library, source, {
    ...options, parallel: 1, now: () => clock,
    sleep: async (ms) => void (clock += ms),
    onStatus: (s) => { if (s.retryAt) breaks.push(Math.round((s.retryAt - clock) / 1000)); },
  }).run(never);
  expect(Math.max(...breaks)).toBeGreaterThanOrEqual(900);
  expect(library.size()).toBe(360);
});

it('still follows links when the list of pages is unavailable', async () => {
  const library = start();
  await new Collector(library, store({ sitemapIndex: async () => { throw new Error('offline'); } }), options).run(never);
  expect(library.size()).toBe(300);
});

it('learns to tell games from other apps by their id', () => {
  const guess = train(linked.concat(hidden), apps);
  expect(guess('com.newstudio.puzzlegame')).toBeGreaterThan(0.5);
  expect(guess('org.city.bank.mobile')).toBeLessThan(0.1);
});

it('reads app ids from a sitemap, ignoring books and duplicates', () => {
  const loc = (u: string) => `<url><loc>https://play.google.com/store/${u}</loc></url>`;
  expect(parseSitemap(loc('apps/details?id=com.a.b') + loc('books/details?id=xyz') + loc('apps/details?id=com.a.b') + loc('apps/details?id=c.D_1'))).toEqual(['com.a.b', 'c.D_1']);
});
