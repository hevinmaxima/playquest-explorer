import gplay from 'google-play-scraper';
import { parseSimilar, type RawApp, type RawDataSafety, type RawListed, type RawReview } from './normalize.ts';
import type { RawPermission } from './permissions.ts';

/**
 * Thin typed wrapper. The package's own typings describe its enums as single values, so the
 * options are passed loosely here and nowhere else.
 */
type Loose = (options: Record<string, unknown>) => Promise<unknown>;
type Method = 'app' | 'list' | 'search' | 'reviews' | 'datasafety' | 'permissions' | 'developer';
const raw = gplay as unknown as Record<Method, Loose>;
/** The package never gives up on a silent connection by itself, which would freeze an update. */
const requestOptions = { timeout: 15_000 };
const call = (method: Method) => (options: Record<string, unknown>) =>
  raw[method]({ ...options, requestOptions: { ...requestOptions, ...(options.requestOptions as object | undefined) } });
const api = {
  app: call('app'),
  list: call('list'),
  search: call('search'),
  reviews: call('reviews'),
  datasafety: call('datasafety'),
  permissions: call('permissions'),
  developer: call('developer'),
};
const SORT_HELPFULNESS = 1;
const SORT_NEWEST = 2;

export interface PlayLocale {
  lang: string;
  country: string;
}

export const isNotFound = (error: unknown) => /not found|404/i.test(String(error));

export const fetchApp = (appId: string, locale: PlayLocale) => api.app({ appId, ...locale }) as Promise<RawApp>;

/** Google is asking us to slow down. */
export const isBusy = (error: unknown) => [403, 429, 503].includes((error as { status?: number })?.status ?? 0);

async function fetchHtml(appId: string, locale: PlayLocale) {
  let html = '';
  const keepBody = (response: { body: unknown }) => {
    html = String(response.body);
    return response;
  };
  const app = (await api.app({
    appId,
    ...locale,
    requestOptions: { hooks: { afterResponse: [keepBody] } },
  })) as RawApp;
  return { app, html };
}

/**
 * Reads one store page. It also returns the apps that page links to ("similar games", "more by
 * this developer"), which finds new games without any extra request.
 */
export async function fetchPage(appId: string, locale: PlayLocale): Promise<{ app: RawApp; links: string[] }> {
  const { app, html } = await fetchHtml(appId, locale);
  const links = new Set([...html.matchAll(/\/store\/apps\/details\?id=([\w.]+)/g)].map((m) => m[1]!));
  links.delete(appId);
  return { app, links: [...links] };
}

export const fetchChart = async (
  chart: { category: string; collection: 'TOP_FREE' | 'TOP_PAID' | 'GROSSING'; num: number },
  locale: PlayLocale,
) => ((await api.list({ ...chart, ...locale })) as { appId: string }[]).map((a) => a.appId);

export const fetchSearch = async (term: string, num: number, locale: PlayLocale) =>
  ((await api.search({ term, num, ...locale })) as { appId: string }[]).map((a) => a.appId);

/** Reviews and data safety are extras: a listing is still useful when they fail. */
export function fetchExtras(appId: string, locale: PlayLocale) {
  return Promise.all([
    (api.reviews({ appId, ...locale, sort: SORT_HELPFULNESS, num: 80 }) as Promise<{ data: RawReview[] }>)
      .then((r) => r.data)
      .catch((): RawReview[] => []),
    (api.datasafety({ appId, ...locale }) as Promise<RawDataSafety>).catch(() => null),
  ]);
}

export const fetchNewestReviews = async (appId: string, num: number, locale: PlayLocale) =>
  ((await api.reviews({ appId, ...locale, sort: SORT_NEWEST, num })) as { data: RawReview[] }).data;

export const fetchPermissions = (appId: string, locale: PlayLocale) =>
  api.permissions({ appId, ...locale, short: false }) as Promise<RawPermission[]>;

export const fetchSimilar = async (appId: string, locale: PlayLocale) => parseSimilar((await fetchHtml(appId, locale)).html);

export const fetchDeveloper = (devId: string, num: number, locale: PlayLocale) =>
  api.developer({ devId, num, ...locale }) as Promise<RawListed[]>;
