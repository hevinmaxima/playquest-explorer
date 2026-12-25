'use client';

import { useEffect, useState } from 'react';
import { playStoreService } from '@/lib/playStoreService';
import type { Game } from '@/lib/types';

/** Waits for the game itself, which also makes sure the library knows it. */
export function useSimilar(appId: string, ready: boolean): Game[] {
  const [games, setGames] = useState<Game[]>([]);
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    playStoreService
      .getSimilar(appId, controller.signal)
      .then((next) => !controller.signal.aborted && setGames(next))
      // The section is an extra, so it is simply left out.
      .catch(() => {});
    return () => controller.abort();
  }, [appId, ready]);
  return games;
}
