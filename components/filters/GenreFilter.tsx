'use client';

import { useState } from 'react';
import { GENRES } from '@/lib/types';
import { useExplorer } from '../explorer/ExplorerContext';
import { CheckRow, FilterSection } from './controls';

export function GenreFilter() {
  const { filters, summary, actions } = useExplorer();
  const [search, setSearch] = useState('');
  const visible = GENRES.filter((g) => g.label.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <FilterSection title="Genre" tip="genre">
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Find a genre"
        placeholder="Find a genre"
        className="mb-2 h-9 w-full rounded-lg border border-control bg-surface px-3 text-sm placeholder:text-muted"
      />
      <div role="group" aria-label="Genres" className="thin-scroll -mx-1.5 max-h-60 overflow-y-auto">
        {visible.map((g) => (
          <CheckRow
            key={g.id}
            checked={filters.genres.includes(g.id)}
            count={summary?.counts[g.id]}
            onChange={() =>
              actions.setFilters({
                genres: filters.genres.includes(g.id)
                  ? filters.genres.filter((x) => x !== g.id)
                  : [...filters.genres, g.id],
              })
            }
          >
            {g.label}
          </CheckRow>
        ))}
        {visible.length === 0 && <p className="px-1.5 py-2 text-sm text-muted">No genre matches “{search}”.</p>}
      </div>
    </FilterSection>
  );
}
