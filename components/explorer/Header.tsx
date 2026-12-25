'use client';

import { Bookmark, Compass } from 'lucide-react';
import clsx from 'clsx';
import { SearchBox } from '../filters/SearchBox';
import { useExplorer } from './ExplorerContext';
import { FreshnessBadge } from './FreshnessBadge';
import { SettingsPanel } from '../settings/SettingsPanel';
import { ThemeToggle } from './ThemeToggle';

export function Header() {
  const { filters, saved, actions } = useExplorer();
  return (
    <header className="sticky top-0 z-30 border-b bg-surface">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6 md:h-16 md:flex-nowrap md:gap-x-6 md:py-0">
        <div className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
          <Compass aria-hidden className="size-6 text-accent" />
          <h1>
            PlayQuest <span className="font-medium text-muted max-sm:sr-only">Explorer</span>
          </h1>
        </div>
        <div className="order-last w-full md:order-none md:max-w-2xl md:flex-1">
          <SearchBox />
        </div>
        <div className="ml-auto flex items-center gap-1">
          <FreshnessBadge />
          <button
            type="button"
            aria-pressed={filters.savedOnly}
            onClick={() => actions.setFilters({ savedOnly: !filters.savedOnly })}
            className={clsx(
              'inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors',
              filters.savedOnly ? 'bg-accent text-accent-ink' : 'hover:bg-raised',
            )}
          >
            <Bookmark aria-hidden className="size-4" />
            <span className="max-sm:sr-only">Saved</span>
            <span className="tabular-nums">{saved.size}</span>
          </button>
          <ThemeToggle />
          <SettingsPanel />
        </div>
      </div>
    </header>
  );
}
