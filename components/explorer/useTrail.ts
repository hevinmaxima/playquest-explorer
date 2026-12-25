'use client';

import { useMemo } from 'react';
import { extend, follow, NO_TRAIL, parseTrail, previousOf, type Crumb, type Trail } from '@/lib/trail';
import { openAppIdIn, useUrlPath } from './location';

const KEY = 'playquest:trail';

/**
 * Kept per tab, so it survives a reload. The browser's own history entries would be the natural
 * place, but Next.js drops foreign data from them when it loads a page again.
 */
let trail: Trail | null = null;

function read(): Trail {
  if (trail) return trail;
  try {
    trail = parseTrail(sessionStorage.getItem(KEY));
  } catch {
    trail = NO_TRAIL;
  }
  return trail;
}

function write(next: Trail) {
  if (next === trail) return;
  trail = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage is blocked; the trail lasts until reload.
  }
}

export const extendTrail = (from: Crumb, to: string) => write(extend(read(), from, to));
export const leaveTrail = () => write(NO_TRAIL);

/** The game to go back to, or null when this one was opened from the list. */
export function usePreviousGame(): Crumb | null {
  const pathname = useUrlPath();
  return useMemo(() => {
    const appId = openAppIdIn(pathname);
    // Without an open game the trail stays as it is: the Back button may return to it.
    if (appId === null || typeof window === 'undefined') return null;
    // Following the same address twice changes nothing, so this is safe to repeat.
    write(follow(read(), appId));
    return previousOf(read());
  }, [pathname]);
}
