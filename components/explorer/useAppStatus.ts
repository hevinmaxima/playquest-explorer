'use client';

import { useCallback, useEffect, useState } from 'react';
import { playStoreService } from '@/lib/playStoreService';
import type { AppStatus } from '@/lib/settings';

const POLL_MS = 2000;

/** Reads the app status once, then keeps up with the collector while it runs. */
export function useAppStatus() {
  const [status, setStatus] = useState<AppStatus | null>(null);
  const polling = !!status?.collector?.running || !!status?.listImport?.running;

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const tick = async () => {
      const next = await playStoreService.getStatus().catch(() => null);
      if (stopped) return;
      if (next) setStatus(next);
      if (polling) timer = setTimeout(tick, POLL_MS);
    };
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [polling]);

  const run = useCallback(async (change: () => Promise<AppStatus>) => {
    const next = await change();
    setStatus(next);
    return next;
  }, []);

  return { status, run };
}
