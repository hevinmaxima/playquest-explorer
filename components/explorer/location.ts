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

export type Section = 'explore' | 'radar' | 'market';
const PATHS: Record<Section, string> = { explore: '/', radar: '/radar', market: '/market' };
const SECTIONS = Object.keys(PATHS) as Section[];
const KEY = 'playquest:section';

/** The page underneath an open game, and how each page was left. Kept per tab, so it survives a reload. */
let left: ({ section: Section } & Record<Section, string>) | null = null;

function remembered() {
  if (left) return left;
  left = { section: 'explore', explore: '', radar: '', market: '' };
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<typeof left>;
    if (saved.section && SECTIONS.includes(saved.section)) left.section = saved.section;
    for (const key of SECTIONS) if (/^\?/.test(saved[key] ?? '')) left[key] = saved[key]!;
  } catch {
    // Storage is blocked or damaged; the defaults do.
  }
  return left;
}

function note() {
  const { pathname, search } = window.location;
  const section = SECTIONS.find((s) => PATHS[s] === pathname);
  const before = remembered();
  if (!section || (before.section === section && before[section] === search)) return;
  left = { ...before, section, [section]: search };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(left));
  } catch {
    // Lasts until reload.
  }
}

/** Pages of their own, whose address holds something else than the explorer's filters. */
export const hasOwnAddress = (pathname: string) => pathname === PATHS.radar || pathname === PATHS.market;

export function currentSection(): Section {
  note();
  return remembered().section;
}
export const useSection = () => useSyncExternalStore(subscribe, currentSection, (): Section => 'explore');

/** Where a page was left, including its filters. */
export function addressOf(section: Section) {
  note();
  return PATHS[section] + remembered()[section];
}

export function navigate(method: 'push' | 'replace', url: string) {
  note();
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
