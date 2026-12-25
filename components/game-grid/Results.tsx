'use client';

import clsx from 'clsx';
import { CircleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { needsCheckedGames } from '@/lib/filters';
import { formatDate, formatNumber } from '@/lib/format';
import { CollectorBar } from '../collector/CollectorBar';
import { useExplorer } from '../explorer/ExplorerContext';
import { Message, primaryButton, secondaryButton } from '../ui/Message';
import { ActiveFilters } from './ActiveFilters';
import { EmptyState } from './EmptyState';
import { GameCard } from './GameCard';
import { GameTable } from './GameTable';
import { gridClass, GridSkeleton } from './GridSkeleton';
import { Toolbar, type ToolbarProps } from './Toolbar';

/** Loads the next page shortly before the end is reached. The button covers keyboard use. */
function More() {
  const { items, summary, loadMore } = useExplorer();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!button.current) return;
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && loadMore(), { rootMargin: '1500px' });
    observer.observe(button.current);
    return () => observer.disconnect();
  }, [loadMore]);
  return (
    <div className="mt-6 flex flex-col items-center gap-2 text-sm text-muted">
      <button ref={button} type="button" className={`${secondaryButton} text-ink`} onClick={loadMore}>
        Show more games
      </button>
      <span className="tabular-nums">
        Showing {formatNumber(items.length)} of {formatNumber(summary?.total ?? 0)}
      </span>
    </div>
  );
}

function Body() {
  const { status, items, view, hasMore, isStale, retry } = useExplorer();
  if (status === 'error')
    return (
      <Message icon={CircleAlert} title="The games couldn’t be loaded">
        <p>Check that PlayQuest is still running, then try again.</p>
        <button type="button" onClick={retry} className={`${primaryButton} mt-5`}>
          Try again
        </button>
      </Message>
    );
  if (status === 'loading' || (items.length === 0 && (isStale || status === 'searching'))) return <GridSkeleton />;
  if (items.length === 0) return <EmptyState />;
  return (
    <div aria-busy={isStale} className={clsx('transition-opacity', isStale && 'opacity-50')}>
      {view === 'table' ? (
        <GameTable games={items} />
      ) : (
        <ul className={gridClass}>
          {items.map((g) => (
            <li key={g.appId} className="grid min-w-0 grid-cols-1">
              <GameCard game={g} />
            </li>
          ))}
        </ul>
      )}
      {hasMore && <More />}
    </div>
  );
}

export function Results(props: ToolbarProps) {
  const { summary, filters, app } = useExplorer();
  const unread = app?.listedSize ?? 0;
  return (
    <>
      <h2 className="sr-only">Games</h2>
      <CollectorBar />
      <Toolbar {...props} />
      <ActiveFilters />
      {unread > 0 && needsCheckedGames(filters) && (
        <p className="mb-4 text-sm text-muted">
          These filters cover the {formatNumber(app!.librarySize - unread)} games checked so far. The other{' '}
          {formatNumber(unread)} get their rating, features and age rating once collecting reaches them.
        </p>
      )}
      <Body />
      {summary && (
        <p className="mt-10 text-center text-xs text-muted">
          Google Play listings as of {formatDate(summary.asOf)}. Not affiliated with Google. Includes data
          provided by{' '}
          <a href="https://appgoblin.info" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            AppGoblin
          </a>{' '}
          under{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            CC BY 4.0
          </a>
          .
        </p>
      )}
    </>
  );
}
