'use client';

import { RotateCcw, X } from 'lucide-react';
import { activeChips } from '@/lib/filters';
import { useExplorer } from '../explorer/ExplorerContext';

export function ActiveFilters() {
  const { filters, prices, actions } = useExplorer();
  const chips = activeChips(filters, prices.currency);
  if (chips.length === 0) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <ul aria-label="Active filters" className="contents">
        {chips.map((chip) => (
          <li key={chip.id} className="max-w-full">
            <button
              type="button"
              onClick={() => actions.setFilters(chip.clear)}
              aria-label={`Remove filter: ${chip.label}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-accent-soft py-1.5 pr-2.5 pl-3 text-[13px] font-medium text-accent transition-colors hover:bg-raised"
            >
              <span className="truncate">{chip.label}</span>
              <X aria-hidden className="size-3.5 shrink-0" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={actions.resetFilters}
        className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[13px] font-semibold underline-offset-4 hover:underline"
      >
        <RotateCcw aria-hidden className="size-3.5" />
        Reset All Filters
      </button>
    </div>
  );
}
