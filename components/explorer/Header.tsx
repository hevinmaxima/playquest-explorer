'use client';

import { Bookmark, ChartNoAxesCombined, Compass, LayoutGrid, Radar } from 'lucide-react';
import clsx from 'clsx';
import { SearchBox } from '../filters/SearchBox';
import { useExplorer } from './ExplorerContext';
import type { Section } from './location';
import { FreshnessBadge } from './FreshnessBadge';
import { SettingsPanel } from '../settings/SettingsPanel';
import { ThemeToggle } from './ThemeToggle';

const PAGES: { id: Section; href: string; label: string; icon: typeof Radar }[] = [
  { id: 'explore', href: '/', label: 'Explore', icon: LayoutGrid },
  { id: 'radar', href: '/radar', label: 'Fresh Radar', icon: Radar },
  { id: 'market', href: '/market', label: 'Market', icon: ChartNoAxesCombined },
];

function Pages() {
  const { section, actions } = useExplorer();
  return (
    <nav aria-label="Pages" className="flex sm:gap-1">
      {PAGES.map(({ id, href, label, icon: Icon }) => (
        <a
          key={id}
          href={href}
          aria-current={section === id ? 'page' : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            if (section !== id) actions.showSection(id);
          }}
          className={clsx(
            'inline-flex h-10 items-center gap-2 rounded-lg px-2.5 text-sm font-medium whitespace-nowrap transition-colors sm:px-3',
            section === id ? 'bg-accent-soft text-accent' : 'hover:bg-raised',
          )}
        >
          <Icon aria-hidden className="size-4" />
          <span className="max-xl:sr-only">{label}</span>
        </a>
      ))}
    </nav>
  );
}

export function Header() {
  const { filters, saved, section, actions } = useExplorer();
  return (
    <header className="sticky top-0 z-30 border-b bg-surface">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-1 gap-y-2 sm:gap-x-3 px-4 py-2.5 sm:px-6 md:h-16 md:flex-nowrap md:gap-x-6 md:py-0">
        <div className="flex items-center gap-2 font-display text-lg font-bold tracking-tight">
          <Compass aria-hidden className="size-6 text-accent" />
          <h1 className="max-sm:sr-only">
            PlayQuest <span className="font-medium text-muted max-sm:sr-only">Explorer</span>
          </h1>
        </div>
        <Pages />
        <div className="order-last w-full md:order-none md:max-w-2xl md:flex-1">
          <SearchBox />
        </div>
        <div className="ml-auto flex items-center sm:gap-1">
          <FreshnessBadge />
          <button
            type="button"
            aria-pressed={section === 'explore' && filters.savedOnly}
            onClick={() => actions.setFilters({ savedOnly: section !== 'explore' || !filters.savedOnly })}
            className={clsx(
              'inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors',
              section === 'explore' && filters.savedOnly ? 'bg-accent text-accent-ink' : 'hover:bg-raised',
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
