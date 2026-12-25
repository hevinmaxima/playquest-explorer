'use client';

import clsx from 'clsx';
import { Tooltip } from 'radix-ui';
import { useState } from 'react';
import { FilterDrawer } from '../filters/FilterDrawer';
import { FilterPanel } from '../filters/FilterPanel';
import { GameSheet } from '../game-detail/GameSheet';
import { Results } from '../game-grid/Results';
import { ExplorerProvider } from './ExplorerContext';
import { Header } from './Header';

export function Explorer() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  return (
    <ExplorerProvider>
      <Tooltip.Provider delayDuration={200}>
        <Header />
        <div className="mx-auto flex max-w-[1600px] px-4 sm:px-6">
          <aside
            id="filter-sidebar"
            aria-label="Filters"
            className={clsx(
              'thin-scroll sticky top-16 hidden h-[calc(100dvh-4rem)] w-72 shrink-0 overflow-y-auto overscroll-contain pr-5',
              sidebarOpen && 'lg:block',
            )}
          >
            <FilterPanel />
          </aside>
          <main className={clsx('min-w-0 flex-1 py-5', sidebarOpen && 'lg:border-l lg:pl-7')}>
            <Results
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => setSidebarOpen((open) => !open)}
              onOpenDrawer={() => setDrawerOpen(true)}
            />
          </main>
        </div>
        <FilterDrawer open={drawerOpen} onOpenChange={setDrawerOpen} />
        <GameSheet />
      </Tooltip.Provider>
    </ExplorerProvider>
  );
}
