'use client';

import clsx from 'clsx';
import { ChevronDown, FileDown, LayoutGrid, PanelLeftClose, PanelLeftOpen, SlidersHorizontal, Table2 } from 'lucide-react';
import { formatNumber, formatRough } from '@/lib/format';
import { activeChips, SORTS, type SortId } from '@/lib/filters';
import { isPresetActive, PRESETS, togglePreset } from '@/lib/presets';
import type { TipKey } from '@/lib/tooltips';
import { useExplorer } from '../explorer/ExplorerContext';
import { InfoTip } from '../ui/InfoTip';
import { secondaryButton } from '../ui/Message';
import { Pill } from '../ui/Pill';

const SORT_TIPS: Partial<Record<SortId, TipKey>> = {
  gems: 'gems', rating: 'highestRated', growing: 'gain', surge: 'surge', viral: 'launchVelocity', climbers: 'climbers', tier: 'tier',
};
const VIEWS = [
  { id: 'grid', label: 'Card view', icon: LayoutGrid },
  { id: 'table', label: 'Table view', icon: Table2 },
] as const;

export interface ToolbarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenDrawer: () => void;
}

export function Toolbar({ sidebarOpen, onToggleSidebar, onOpenDrawer }: ToolbarProps) {
  const { filters, sort, view, summary, status, exportUrl, actions } = useExplorer();
  const active = activeChips(filters).length;
  const SidebarIcon = sidebarOpen ? PanelLeftClose : PanelLeftOpen;
  return (
    <>
      <div role="group" aria-label="Quick filters" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {PRESETS.map((p) => (
          <Pill
            key={p.id}
            active={isPresetActive(p, filters)}
            title={p.description}
            onClick={() => {
              const patch = { ...filters, ...togglePreset(p, filters) };
              const leaving = isPresetActive(p, filters);
              if (!p.sort) actions.setFilters(togglePreset(p, filters));
              else actions.setState({ filters: patch, sort: !leaving ? p.sort : sort === p.sort ? 'relevance' : sort });
            }}
            className="px-4 py-2 text-sm"
          >
            {p.label}
          </Pill>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onOpenDrawer} className={clsx(secondaryButton, 'lg:hidden')}>
          <SlidersHorizontal aria-hidden className="size-4" />
          Filters{active > 0 && ` (${active})`}
        </button>
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-expanded={sidebarOpen}
          aria-controls="filter-sidebar"
          className={clsx(secondaryButton, 'max-lg:hidden')}
        >
          <SidebarIcon aria-hidden className="size-4" />
          {sidebarOpen ? 'Hide filters' : `Show filters${active > 0 ? ` (${active})` : ''}`}
        </button>
        <p aria-live="polite" className="ml-2 text-sm text-muted">
          {status === 'loading' && 'Loading games…'}
          {summary && (
            <>
              <span className="font-display text-lg font-semibold text-ink tabular-nums">{formatNumber(summary.total)}</span>{' '}
              {summary.total === 1 ? 'game' : 'games'}
              {summary.estimate !== null && (
                <span className="inline-flex items-center gap-1.5">
                  , of about {formatRough(summary.estimate)} in the store
                  <InfoTip tip="estimate" label="this estimate" />
                </span>
              )}
              {status === 'searching' && ', searching Google Play…'}
            </>
          )}
        </p>

        <div className="flex items-center gap-2 max-sm:w-full sm:ml-auto">
          {!!summary?.total && (
            <a href={exportUrl} download title="Download these games as a spreadsheet" className={secondaryButton}>
              <FileDown aria-hidden className="size-4" />
              <span className="max-sm:sr-only">Export</span>
            </a>
          )}
          <InfoTip tip={SORT_TIPS[sort] ?? 'sort'} label="sorting" />
          <div className="relative max-sm:flex-1">
            <select
              aria-label="Sort by"
              value={sort}
              onChange={(e) => actions.setSort(e.target.value as SortId)}
              className="h-[38px] w-full appearance-none rounded-lg border border-line bg-surface pr-9 pl-3 text-sm font-medium hover:border-control"
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted" />
          </div>
          <div role="group" aria-label="View" className="flex rounded-lg border bg-surface p-0.5">
            {VIEWS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-label={label}
                title={label}
                aria-pressed={view === id}
                onClick={() => actions.setView(id)}
                className={clsx(
                  'grid h-8 w-9 place-items-center rounded-md transition-colors',
                  view === id ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink',
                )}
              >
                <Icon aria-hidden className="size-4" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
