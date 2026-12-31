'use client';

import { useCallback, useEffect, useState } from 'react';
import { playStoreService } from '@/lib/playStoreService';
import type { Radar, RadarQuery } from '@/lib/radar';

const REFRESH_MS = 30_000;

/** `growing`: games are being read in the background. The list then refreshes while the user is at the top. */
export function useRadar({ days, genre }: RadarQuery, growing: boolean, country: string | undefined) {
  const key = `${country ?? ''}|${days}|${genre ?? ''}`;
  const [loaded, setLoaded] = useState<{ key: string; radar: Radar } | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    playStoreService
      .getRadar({ days, genre }, controller.signal)
      .then((radar) => {
        if (controller.signal.aborted) return;
        setFailed(false);
        setLoaded({ key, radar });
      })
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
  }, [key, days, genre, version]);

  useEffect(() => {
    if (!growing) return;
    const timer = setInterval(() => window.scrollY <= 300 && setVersion((v) => v + 1), REFRESH_MS);
    return () => clearInterval(timer);
  }, [growing]);

  const retry = useCallback(() => {
    setFailed(false);
    setVersion((v) => v + 1);
  }, []);
  return { radar: loaded?.radar ?? null, isStale: !!loaded && loaded.key !== key, failed, retry };
}
