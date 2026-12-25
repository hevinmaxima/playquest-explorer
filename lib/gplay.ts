import gplay from 'google-play-scraper';
import type { RawApp, RawDataSafety, RawReview } from './normalize.ts';

/**
 * Thin typed wrapper. The package's own typings describe its enums as single values, so the
 * options are passed loosely here and nowhere else.
 */
type Loose = (options: Record<string, unknown>) => Promise<unknown>;
type Method = 'app' | 'list' | 'search' | 'reviews' | 'datasafety';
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
};
const SORT_HELPFULNESS = 1;

export interface PlayLocale {
  lang: string;
  country: string;
}

export const isNotFound = (error: unknown) => /not found|404/i.test(String(error));

export const fetchApp = (appId: string, locale: PlayLocale) => api.app({ appId, ...locale }) as Promise<RawApp>;

/** Google is asking us to slow down. */
export const isBusy = (error: unknown) => [403, 429, 503].includes((error as { status?: number })?.status ?? 0);

/**
 * Reads one store page. It also returns the apps that page links to ("similar games", "more by
 * this developer"), which finds new games without any extra request.
 */
export async function fetchPage(appId: string, locale: PlayLocale): Promise<{ app: RawApp; links: string[] }> {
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
