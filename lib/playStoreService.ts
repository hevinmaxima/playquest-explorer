import type { MarketAnswer, MarketBy } from './market';
import type { QueryResult } from './query';
import type { Radar, RadarQuery } from './radar';
import type { AppStatus, Settings } from './settings';
import type { DeepBehavior, GameDetail, RelatedGames } from './types';

/**
 * The only way the UI gets data. It talks to our own API routes, which pick an adapter
 * (see lib/adapters), so changing the data source never touches a component.
 */
export class ServiceError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`Request failed with status ${status}`);
    this.status = status;
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal, cache: 'no-store' });
  if (!response.ok) throw new ServiceError(response.status);
  return (await response.json()) as T;
}

async function post(path: string, body: unknown = {}, signal?: AbortSignal): Promise<Response> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) throw new ServiceError(response.status);
  return response;
}

const details = new Map<string, GameDetail>();
const inspections = new Map<string, DeepBehavior>();
const game = (appId: string) => `/api/games/${encodeURIComponent(appId)}`;

export const playStoreService = {
  /** `query` is the page's own query string, see lib/url-state.ts. */
  async query(query: string, saved: string[], offset: number, signal?: AbortSignal): Promise<QueryResult> {
    return (await post('/api/query', { query, saved, offset }, signal)).json() as Promise<QueryResult>;
  },

  /** Adds matching games from the rest of the store. Resolves to how many were new. */
  searchStore: (text: string, signal?: AbortSignal) =>
    get<{ added: number }>(`/api/search?q=${encodeURIComponent(text)}`, signal).then((r) => r.added),

  /** Resolves to null when the game does not exist. Reopening a game is instant. */
  async getGame(appId: string, signal?: AbortSignal): Promise<GameDetail | null> {
    const known = details.get(appId);
    if (known) return known;
    try {
      const detail = await get<GameDetail>(game(appId), signal);
      details.set(appId, detail);
      return detail;
    } catch (error) {
      if (error instanceof ServiceError && error.status === 404) return null;
      throw error;
    }
  },
  /** Suggestions from the catalog: same gameplay, same ecosystem, fairer alternatives, same studio. */
  getRelated: (appId: string, signal?: AbortSignal) => get<RelatedGames>(`${game(appId)}/similar`, signal),

  /**
   * The on-demand inspector: recent reviews, permissions and store recommendations. Only call it for
   * a game that was opened. Resolves to null when there is no such game.
   */
  async inspect(appId: string, signal?: AbortSignal): Promise<DeepBehavior | null> {
    const known = inspections.get(appId);
    if (known) return known;
    try {
      const found = await get<DeepBehavior>(`/api/game/${encodeURIComponent(appId)}`, signal);
      // Anything incomplete is worth asking for again the next time.
      if (found.source === 'live' && !found.partial) inspections.set(appId, found);
      return found;
    } catch (error) {
      if (error instanceof ServiceError && error.status === 404) return null;
      throw error;
    }
  },

  getRadar: ({ days, genre }: RadarQuery, signal?: AbortSignal) =>
    get<Radar>(`/api/radar?days=${days}${genre ? `&genre=${genre}` : ''}`, signal),

  getMarket: (by: MarketBy, signal?: AbortSignal) => get<MarketAnswer>(`/api/market?by=${by}`, signal),

  exportUrl: (query: string, saved: string[] | null) =>
    `/api/export?${[query, saved && `ids=${saved.join(',')}`].filter(Boolean).join('&')}`,

  getStatus: () => get<AppStatus>('/api/settings'),
  /** `freeList` lets the present pass through Google's list go beyond the daily limit. */
  saveSettings: async (change: Partial<Settings> & { freeList?: boolean }) => (await post('/api/settings', change)).json() as Promise<AppStatus>,
  /** Sends a list of apps to be imported. Rejects with a message meant for the user. */
  async importList(file: File): Promise<AppStatus> {
    const response = await fetch(`/api/import?name=${encodeURIComponent(file.name)}`, { method: 'POST', body: file });
    if (!response.ok) {
      const { error } = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(error ?? 'The file could not be imported.');
    }
    return get<AppStatus>('/api/settings');
  },
  shutDown: () => post('/api/shutdown'),

  /** Drops remembered details, for example after switching country. */
  forget: () => {
    details.clear();
    inspections.clear();
  },
};
