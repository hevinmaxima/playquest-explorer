'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { playStoreService } from '@/lib/playStoreService';
import { PAGE_SIZE, type QuerySummary } from '@/lib/query';
import type { Game } from '@/lib/types';

const REFRESH_MS = 10_000;

interface Loaded {
  key: string;
  items: Game[];
  summary: QuerySummary;
  /** Rows asked for so far. Can exceed `items`, because repeated games are dropped. */
  offset: number;
}

/**
 * Loads results page by page. `growing` means that games are being added in the background; the list
 * then refreshes by itself, but only while the user is at the top, so it never moves under them.
 */
export function useGames(query: string, search: string, saved: string[] | null, growing: boolean) {
  const key = saved ? `${query}#${saved.join(',')}` : query;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [searched, setSearched] = useState('');
  const more = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    more.current?.abort();
    more.current = null;
    playStoreService
      .query(query, saved ?? [], 0, controller.signal)
      .then(({ items, summary }) => {
        if (controller.signal.aborted || !summary) return;
        setFailed(false);
        setLoaded({ key, items, summary, offset: PAGE_SIZE });
      })
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
    // `key` stands for both `query` and `saved`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);

  const wantsSearch = !!loaded?.summary.searchesStore && search.length >= 2;
  useEffect(() => {
    if (!wantsSearch) return;
    const controller = new AbortController();
    playStoreService
      .searchStore(search, controller.signal)
      // The library still answers the search when Google Play is out of reach.
      .catch(() => 0)
      .then((added) => {
        if (controller.signal.aborted) return;
        setSearched(search);
        if (added > 0) setVersion((v) => v + 1);
      });
    return () => controller.abort();
  }, [wantsSearch, search]);

  const isGrowing = growing || loaded?.summary.complete === false;
  useEffect(() => {
    if (!isGrowing) return;
    const timer = setInterval(() => window.scrollY <= 300 && setVersion((v) => v + 1), REFRESH_MS);
    return () => clearInterval(timer);
  }, [isGrowing]);

  const loadMore = useCallback(() => {
    if (!loaded || loaded.key !== key || more.current) return;
    const controller = new AbortController();
    more.current = controller;
    playStoreService
      .query(query, saved ?? [], loaded.offset, controller.signal)
      .then(({ items }) => {
        if (controller.signal.aborted) return;
        more.current = null;
        setLoaded((now) => {
          if (!now || now.key !== key) return now;
          const known = new Set(now.items.map((g) => g.appId));
          return { ...now, items: [...now.items, ...items.filter((g) => !known.has(g.appId))], offset: now.offset + PAGE_SIZE };
        });
      })
      .catch(() => {
        // The button stays, so the user can simply try again.
        if (more.current === controller) more.current = null;
      });
  }, [loaded, key, query, saved]);

  const reload = useCallback(() => {
    playStoreService.forget();
    setFailed(false);
    setLoaded(null);
    setVersion((v) => v + 1);
  }, []);

  return {
    items: loaded?.items ?? [],
    summary: loaded?.summary ?? null,
    hasMore: !!loaded && loaded.offset < loaded.summary.total,
    /** The list still belongs to the previous filters. */
    isStale: !!loaded && loaded.key !== key,
    failed,
    searching: wantsSearch && searched !== search,
    loadMore,
    reload,
  };
}
