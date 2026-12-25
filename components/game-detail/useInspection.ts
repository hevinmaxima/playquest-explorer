'use client';

import { useEffect, useState } from 'react';
import { playStoreService } from '@/lib/playStoreService';
import type { DeepBehavior } from '@/lib/types';

export type Inspection =
  | { status: 'loading' | 'error'; behavior: null }
  | { status: 'ready'; behavior: DeepBehavior };

/** Recent reviews, permissions and store recommendations. Mount with `key={appId}`. */
export function useInspection(appId: string) {
  const [state, setState] = useState<Inspection>({ status: 'loading', behavior: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    playStoreService
      .inspect(appId, controller.signal)
      .then((behavior) => {
        if (!controller.signal.aborted) setState(behavior ? { status: 'ready', behavior } : { status: 'error', behavior: null });
      })
      .catch(() => !controller.signal.aborted && setState({ status: 'error', behavior: null }));
    return () => controller.abort();
  }, [appId, attempt]);
  const retryInspection = () => {
    setState({ status: 'loading', behavior: null });
    setAttempt((n) => n + 1);
  };
  return { inspection: state, retryInspection };
}
