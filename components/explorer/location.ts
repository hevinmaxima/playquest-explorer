'use client';

import { useSyncExternalStore } from 'react';

/**
 * The current URL as a synchronous store.
 *
 * Next.js also reports native history calls through useSearchParams, but as a deferred
 * transition. That is too late for controls whose next value depends on the current one, such as
 * a slider while an arrow key is held down.
 */
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function navigate(method: 'push' | 'replace', url: string) {
  if (method === 'push') window.history.pushState(null, '', url);
  else window.history.replaceState(null, '', url);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

export const useUrlPath = () => useSyncExternalStore(subscribe, () => window.location.pathname, () => '/');
export const useUrlQuery = () => useSyncExternalStore(subscribe, () => window.location.search, () => '');

export function openAppIdIn(pathname: string): string | null {
  const id = pathname.match(/^\/game\/([^/]+)$/)?.[1];
  try {
    return id ? decodeURIComponent(id) : null;
  } catch {
    return id ?? null;
  }
}
