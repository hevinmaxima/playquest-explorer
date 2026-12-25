'use client';

import { createContext, use, useMemo, type ReactNode } from 'react';
import { DEFAULT_FILTERS, type Filters, type PriceScale, type SortId } from '@/lib/filters';
import { playStoreService } from '@/lib/playStoreService';
import type { QuerySummary } from '@/lib/query';
import type { AppStatus, Settings } from '@/lib/settings';
import type { Game } from '@/lib/types';
import { parseState, serializeState, type ExplorerState, type ViewMode } from '@/lib/url-state';
import { navigate, useUrlPath, useUrlQuery } from './location';
import { useAppStatus } from './useAppStatus';
import { useGames } from './useGames';
import { useSaved } from './useSaved';

interface ExplorerValue extends ExplorerState {
  /** The games loaded so far for the current filters. */
  items: Game[];
  /** Totals and counts, or null until the first answer arrives. */
  summary: QuerySummary | null;
  hasMore: boolean;
  loadMore: () => void;
  isStale: boolean;
  status: 'loading' | 'searching' | 'ready' | 'error';
  retry: () => void;
  /** Identifies the current filters and order. */
  listKey: string;
  exportUrl: string;
  saved: ReadonlySet<string>;
  prices: PriceScale;
  app: AppStatus | null;
  changeSettings: (change: Partial<Settings>) => Promise<void>;
  importList: (file: File) => Promise<void>;
  openAppId: string | null;
  gameHref: (appId: string) => string;
  actions: typeof actions;
}

const ExplorerContext = createContext<ExplorerValue | null>(null);

export function useExplorer() {
  const value = use(ExplorerContext);
  if (!value) throw new Error('useExplorer must be used inside ExplorerProvider');
  return value;
}

/* The URL is the single source of truth. Actions read it at call time, so quick successive
   changes never overwrite each other. */

const readUrl = () => parseState(new URLSearchParams(window.location.search));
const withQuery = (path: string, query: string) => (query ? `${path}?${query}` : path);

function replaceState(patch: Partial<ExplorerState>) {
  const query = serializeState({ ...readUrl(), ...patch });
  navigate('replace', withQuery(window.location.pathname, query));
}

const actions = {
  setFilters: (patch: Partial<Filters>) => replaceState({ filters: { ...readUrl().filters, ...patch } }),
  resetFilters: () => replaceState({ filters: DEFAULT_FILTERS }),
  setSort: (sort: SortId) => replaceState({ sort }),
  setView: (view: ViewMode) => replaceState({ view }),
  openGame: (appId: string) =>
    navigate('push', withQuery(`/game/${appId}`, serializeState(readUrl()))),
  // Replaces rather than pushes, so Back does not reopen what was just closed.
  closeGame: () => navigate('replace', withQuery('/', serializeState(readUrl()))),
  showDeveloper: (developer: string) => {
    const query = serializeState({ ...readUrl(), filters: { ...DEFAULT_FILTERS, developer } });
    navigate('push', withQuery('/', query));
    window.scrollTo({ top: 0 });
  },
};

const DOLLARS: PriceScale = { min: 0.99, max: 20, step: 0.01, currency: 'USD' };

export function ExplorerProvider({ children }: { children: ReactNode }) {
  const pathname = useUrlPath();
  const query = useUrlQuery();
  const state = useMemo(() => parseState(new URLSearchParams(query)), [query]);
  const { filters, sort } = state;
  const saved = useSaved();
  const savedList = useMemo(() => (filters.savedOnly ? [...saved] : null), [filters.savedOnly, saved]);
  const { status: app, run } = useAppStatus();
  const listKey = serializeState({ filters, sort, view: 'grid' });
  const { items, summary, failed, reload, searching, ...list } = useGames(
    listKey,
    filters.q,
    savedList,
    !!app?.collector?.running || !!app?.listImport?.running,
  );

  const changeSettings = async (change: Partial<Settings>) => {
    const before = app?.settings.country;
    const { settings } = await run(() => playStoreService.saveSettings(change));
    if (settings.country !== before) reload();
  };

  const openAppId = useMemo(() => {
    const id = pathname.match(/^\/game\/([^/]+)$/)?.[1];
    try {
      return id ? decodeURIComponent(id) : null;
    } catch {
      return id ?? null;
    }
  }, [pathname]);

  const value: ExplorerValue = {
    ...state,
    ...list,
    items,
    summary,
    status: summary ? (searching ? 'searching' : 'ready') : failed ? 'error' : 'loading',
    retry: reload,
    listKey,
    exportUrl: playStoreService.exportUrl(listKey, savedList),
    saved,
    prices: summary?.prices ?? DOLLARS,
    app,
    changeSettings,
    importList: async (file) => {
      await run(() => playStoreService.importList(file));
    },
    openAppId,
    gameHref: (appId) => withQuery(`/game/${appId}`, serializeState(state)),
    actions,
  };
  return <ExplorerContext value={value}>{children}</ExplorerContext>;
}
