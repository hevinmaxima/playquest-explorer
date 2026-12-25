'use client';

import { useEffect, useState } from 'react';
import { playStoreService } from '@/lib/playStoreService';
import type { RelatedGames } from '@/lib/types';

/** Waits for the game itself, which also makes sure the library knows it. */
export function useRelated(appId: string, ready: boolean): RelatedGames | null {
  const [games, setGames] = useState<RelatedGames | null>(null);
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    playStoreService
      .getRelated(appId, controller.signal)
      .then((next) => !controller.signal.aborted && setGames(next))
      // The section is an extra, so it is simply left out.
      .catch(() => {});
    return () => controller.abort();
  }, [appId, ready]);
  return games;
}
