import { gunzipSync } from 'node:zlib';

/**
 * Google publishes a list of every page in the store for search engines: two index files that point
 * to about 90,000 small files. Each holds roughly 50 apps in no particular order, which also makes
 * any handful of files a fair random sample of the store.
 */
const INDEXES = [0, 1].map((n) => `https://play.google.com/sitemaps/sitemaps-index-${n}.xml`);

async function read(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw Object.assign(new Error(`Sitemap answered ${response.status}`), { status: response.status });
  const body = Buffer.from(await response.arrayBuffer());
  return (body[0] === 0x1f && body[1] === 0x8b ? gunzipSync(body) : body).toString('utf8');
}

export async function fetchSitemapIndex(): Promise<string[]> {
  const texts = await Promise.all(INDEXES.map(read));
  return texts.flatMap((t) => [...t.matchAll(/<loc>(https:\/\/play\.google\.com\/sitemaps\/[^<]+)<\/loc>/g)].map((m) => m[1]!));
}

export const parseSitemap = (xml: string) => [
  ...new Set([...xml.matchAll(/<loc>https:\/\/play\.google\.com\/store\/apps\/details\?id=([\w.]+)/g)].map((m) => m[1]!)),
];

export const fetchSitemapFile = async (url: string) => parseSitemap(await read(url));
