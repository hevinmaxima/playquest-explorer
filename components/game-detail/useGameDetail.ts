'use client';

import { useEffect, useState } from 'react';
import { playStoreService } from '@/lib/playStoreService';
import type { GameDetail } from '@/lib/types';

type Result = { status: 'loading' | 'missing' | 'error' } | { status: 'ready'; detail: GameDetail };

/** Mount with `key={appId}` so that every game starts from a clean state. */
export function useGameDetail(appId: string) {
  const [result, setResult] = useState<Result>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    playStoreService
      .getGame(appId, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) setResult(detail ? { status: 'ready', detail } : { status: 'missing' });
      })
      .catch(() => !controller.signal.aborted && setResult({ status: 'error' }));
    return () => controller.abort();
  }, [appId, attempt]);

  const retry = () => {
    setResult({ status: 'loading' });
    setAttempt((n) => n + 1);
  };
  return { result, retry };
}
