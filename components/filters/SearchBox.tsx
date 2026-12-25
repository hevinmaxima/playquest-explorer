'use client';

import { Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useExplorer } from '../explorer/ExplorerContext';
import { InfoTip } from '../ui/InfoTip';

const DEBOUNCE_MS = 300;

export function SearchBox() {
  const { filters, actions } = useExplorer();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(filters.q);
  const [synced, setSynced] = useState(filters.q);

  // The query changed somewhere else (chip, reset, Back button), so follow it.
  if (filters.q !== synced) {
    setSynced(filters.q);
    if (filters.q !== text.trim()) setText(filters.q);
  }

  const next = text.trim();
  useEffect(() => {
    if (next === synced) return;
    const timer = setTimeout(() => actions.setFilters({ q: next }), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [next, synced, actions]);

  return (
    <div role="search" className="flex items-center gap-2">
      <div className="relative flex-1">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <input
          ref={input}
          type="search"
          value={text}
          maxLength={100}
          onChange={(e) => setText(e.target.value)}
          aria-label="Search games"
          placeholder="Search by game, developer or tag"
          className="h-10 w-full rounded-lg border border-control bg-bg pr-9 pl-9 text-[15px] placeholder:text-muted"
        />
        {text && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setText('');
              actions.setFilters({ q: '' });
              input.current?.focus();
            }}
            className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted hover:text-ink"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}
      </div>
      <InfoTip tip="search" label="search" />
    </div>
  );
}
