'use client';

import { useMemo, useSyncExternalStore } from 'react';

const KEY = 'playquest:saved';
const listeners = new Set<() => void>();
// Used when the browser blocks storage, so bookmarks still work until the tab closes.
let fallback = '[]';

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? '[]';
  } catch {
    return fallback;
  }
}

function parse(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function toggleSaved(appId: string) {
  const ids = parse(read());
  const next = JSON.stringify(ids.includes(appId) ? ids.filter((id) => id !== appId) : [...ids, appId]);
  fallback = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Storage is full or blocked; the in-memory copy above still applies.
  }
  listeners.forEach((l) => l());
}

export function useSaved(): ReadonlySet<string> {
  const raw = useSyncExternalStore(subscribe, read, () => '[]');
  return useMemo(() => new Set(parse(raw)), [raw]);
}
