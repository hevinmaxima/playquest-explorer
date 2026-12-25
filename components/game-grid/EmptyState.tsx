'use client';

import { Bookmark, DatabaseZap, SearchX } from 'lucide-react';
import { activeChips } from '@/lib/filters';
import { formatNumber } from '@/lib/format';
import { useExplorer } from '../explorer/ExplorerContext';
import { Message, primaryButton, secondaryButton } from '../ui/Message';

export function EmptyState() {
  const { filters, summary, saved, prices, app, actions } = useExplorer();
  const chips = activeChips(filters, prices.currency);

  if (filters.savedOnly && saved.size === 0)
    return (
      <Message icon={Bookmark} title="You haven’t saved any games yet">
        <p>Use the bookmark button on any game to keep it here.</p>
        <button type="button" className={`${primaryButton} mt-5`} onClick={() => actions.setFilters({ savedOnly: false })}>
          Browse all games
        </button>
      </Message>
    );

  if (summary?.librarySize === 0)
    return (
      <Message icon={DatabaseZap} title={app?.collector?.running ? 'The first games are on their way' : 'This library is still empty'}>
        <p>
          {app?.collector?.running
            ? 'They appear here by themselves within a few seconds.'
            : 'Each country has its own library. Press “Collect all games” above to start filling this one.'}
        </p>
      </Message>
    );

  const suggestions = summary?.suggestions ?? [];
  return (
    <Message icon={SearchX} title="No games match all of these filters">
      <p>
        You’re filtering by <span className="font-medium text-ink">{chips.map((c) => c.label).join(', ')}</span>.
      </p>
      {suggestions.length > 0 ? (
        <>
          <p className="mt-5 mb-2 text-sm">One of these changes would bring games back:</p>
          <ul className="flex flex-col items-center gap-2">
            {suggestions.map((s) => (
              <li key={s.label}>
                <button type="button" className={`${secondaryButton} text-ink`} onClick={() => actions.setFilters(s.patch)}>
                  {s.label}
                  <span className="font-normal text-muted">
                    shows {formatNumber(s.count)} {s.count === 1 ? 'game' : 'games'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-2">Removing one filter isn’t enough here, so try starting over.</p>
      )}
      <button type="button" className={`${primaryButton} mt-6`} onClick={actions.resetFilters}>
        Reset All Filters
      </button>
    </Message>
  );
}
