'use client';

import { createContext, use, useMemo, type ReactNode } from 'react';
import { DEFAULT_FILTERS, type Filters, type PriceScale, type SortId } from '@/lib/filters';
import type { MarketBy } from '@/lib/market';
import { playStoreService } from '@/lib/playStoreService';
import type { QuerySummary } from '@/lib/query';
import { RADAR_DAYS, type RadarQuery } from '@/lib/radar';
import type { AppStatus, Settings } from '@/lib/settings';
import { GENRES, type Game } from '@/lib/types';
import { parseState, serializeState, type ExplorerState, type ViewMode } from '@/lib/url-state';
import type { Crumb } from '@/lib/trail';
import { addressOf, currentSection, hasOwnAddress, navigate, openAppIdIn, useSection, useUrlPath, useUrlQuery, type Section } from './location';
import { extendTrail, leaveTrail } from './useTrail';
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
  /** Which page is shown, also while a game is open on top of it. */
  section: Section;
  radarQuery: RadarQuery;
  marketBy: MarketBy;
  changeSettings: (change: Partial<Settings> & { freeList?: boolean }) => Promise<void>;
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

const queryOf = (address: string) => address.split('?')[1] ?? '';
/** On a page with its own address, the explorer's state is where it was left. */
const exploreQuery = () => (hasOwnAddress(window.location.pathname) ? queryOf(addressOf('explore')) : window.location.search);
const readUrl = () => parseState(new URLSearchParams(exploreQuery()));
const withQuery = (path: string, query: string) => (query ? `${path}?${query}` : path);

function replaceState(patch: Partial<ExplorerState>) {
  const query = serializeState({ ...readUrl(), ...patch });
  // Searching from another page leads to the explorer, and Back returns.
  if (hasOwnAddress(window.location.pathname)) navigate('push', withQuery('/', query));
  else navigate('replace', withQuery(window.location.pathname, query));
}

function readRadar(query: string): RadarQuery {
  const params = new URLSearchParams(query);
  return {
    days: RADAR_DAYS.find((d) => String(d) === params.get('days')) ?? 30,
    genre: GENRES.find((g) => g.id.toLowerCase() === params.get('genre'))?.id ?? null,
  };
}
function writeRadar({ days, genre }: RadarQuery) {
  const params = new URLSearchParams();
  if (days !== 30) params.set('days', String(days));
  if (genre) params.set('genre', genre.toLowerCase());
  return params.toString();
}

const actions = {
  setFilters: (patch: Partial<Filters>) => replaceState({ filters: { ...readUrl().filters, ...patch } }),
  /** Changes filters and order in one step. */
  setState: replaceState,
  resetFilters: () => replaceState({ filters: DEFAULT_FILTERS }),
  setSort: (sort: SortId) => replaceState({ sort }),
  setView: (view: ViewMode) => replaceState({ view }),
  /** `from` is the game being looked at, when one leads to another. */
  openGame: (appId: string, from?: Crumb) => {
    if (from) extendTrail(from, appId);
    else leaveTrail();
    navigate('push', withQuery(`/game/${appId}`, serializeState(readUrl())));
  },
  /** Every step of the trail is a history entry, so this is the same as the browser's Back button. */
  previousGame: () => window.history.back(),
  // Replaces rather than pushes, so Back does not reopen what was just closed.
  closeGame: () =>
    navigate('replace', currentSection() === 'explore' ? withQuery('/', serializeState(readUrl())) : addressOf(currentSection())),
  showSection: (section: Section) => {
    navigate('push', addressOf(section));
    window.scrollTo({ top: 0 });
  },
  setMarketBy: (by: MarketBy) => navigate('replace', by === 'style' ? '/market?by=style' : '/market'),
  /** Opens the explorer with only these filters. */
  showGames: (filters: Partial<Filters>, sort: SortId) => {
    navigate('push', withQuery('/', serializeState({ ...readUrl(), filters: { ...DEFAULT_FILTERS, ...filters }, sort })));
    window.scrollTo({ top: 0 });
  },
  setRadar: (patch: Partial<RadarQuery>) =>
    navigate('replace', withQuery('/radar', writeRadar({ ...readRadar(window.location.search), ...patch }))),
  showDeveloper: (developer: string) => {
    const query = serializeState({ ...readUrl(), filters: { ...DEFAULT_FILTERS, developer } });
    navigate('push', withQuery('/', query));
    window.scrollTo({ top: 0 });
  },
};

const DOLLARS: PriceScale = { min: 0.99, max: 20, step: 0.01, currency: 'USD' };

export function ExplorerProvider({ children }: { children: ReactNode }) {
  const pathname = useUrlPath();
  const section = useSection();
  const urlQuery = useUrlQuery();
  const query = hasOwnAddress(pathname) ? queryOf(addressOf('explore')) : urlQuery;
  const radarAddress = section === 'radar' ? addressOf('radar') : '';
  const radarQuery = useMemo(() => readRadar(queryOf(radarAddress)), [radarAddress]);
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

  const changeSettings = async (change: Partial<Settings> & { freeList?: boolean }) => {
    const before = app?.settings.country;
    const { settings } = await run(() => playStoreService.saveSettings(change));
    if (settings.country !== before) reload();
  };

  const openAppId = openAppIdIn(pathname);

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
    section,
    radarQuery,
    marketBy: section === 'market' && queryOf(addressOf('market')) === 'by=style' ? 'style' : 'genre',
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
