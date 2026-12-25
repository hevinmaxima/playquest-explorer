'use client';

import { ArrowDown, ArrowUp } from 'lucide-react';
import type { SortId } from '@/lib/filters';
import { formatDate, formatInstalls, formatMonth, formatNumber, formatRating, formatSize, genreShort } from '@/lib/format';
import { TIER_INFO } from '@/lib/monetization';
import type { TipKey } from '@/lib/tooltips';
import type { Game } from '@/lib/types';
import { useExplorer } from '../explorer/ExplorerContext';
import { GameIcon } from '../ui/GameIcon';
import { InfoTip } from '../ui/InfoTip';
import { GameLink, GrowthText, PriceText, SaveButton, Traits } from './parts';

const COLUMNS: { label: string; tip: TipKey; sort?: SortId; numeric?: boolean }[] = [
  { label: 'Rating', tip: 'rating', sort: 'rating', numeric: true },
  { label: 'Ratings', tip: 'ratingCount', sort: 'ratings', numeric: true },
  { label: 'Downloads', tip: 'installs', sort: 'installs', numeric: true },
  { label: '7-Day Growth', tip: 'weeklyGrowth', sort: 'growing', numeric: true },
  { label: 'Size', tip: 'size', numeric: true },
  { label: 'Price', tip: 'price', sort: 'price' },
  { label: 'Ads, IAP, offline', tip: 'monetization' },
  { label: 'Monetization Tier', tip: 'tier', sort: 'tier' },
  { label: 'Updated', tip: 'updated', sort: 'updated' },
];

/** Sorted from low to high, unlike the rest. */
const ASCENDING: readonly (SortId | undefined)[] = ['price', 'tier'];

export function GameTable({ games }: { games: Game[] }) {
  const { sort, actions } = useExplorer();
  const cell = 'px-2.5 py-2.5 whitespace-nowrap';
  return (
    <div className="thin-scroll relative overflow-x-auto rounded-2xl border bg-surface">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Games compared by rating, downloads, growth, size, price, monetization and update date</caption>
        <thead className="border-b text-[13px]">
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-surface px-3 py-2.5 font-semibold">Game</th>
            {COLUMNS.map((c) => {
              const active = c.sort === sort;
              const Arrow = ASCENDING.includes(c.sort) ? ArrowUp : ArrowDown;
              return (
                <th
                  key={c.label}
                  scope="col"
                  aria-sort={active ? (ASCENDING.includes(c.sort) ? 'ascending' : 'descending') : undefined}
                  className={`${cell} font-semibold`}
                >
                  <span className={`flex items-center gap-1.5 ${c.numeric ? 'justify-end' : ''}`}>
                    {c.sort ? (
                      <button
                        type="button"
                        onClick={() => actions.setSort(active ? 'relevance' : c.sort!)}
                        className="inline-flex items-center gap-1 rounded hover:text-accent"
                      >
                        {c.label}
                        {active && <Arrow aria-hidden className="size-3.5" />}
                      </button>
                    ) : (
                      c.label
                    )}
                    <InfoTip tip={c.tip} label={c.label} />
                  </span>
                </th>
              );
            })}
            <th scope="col" className="px-3"><span className="sr-only">Save</span></th>
          </tr>
        </thead>
        <tbody>
          {games.map((g) => (
            <tr key={g.appId} className="group border-b last:border-b-0 hover:bg-raised">
              <th scope="row" className="sticky left-0 z-10 max-w-44 bg-surface px-3 py-2 font-normal group-hover:bg-raised sm:max-w-60">
                <span className="flex items-center gap-3">
                  <GameIcon src={g.icon} title={g.title} className="size-10" />
                  <span className="min-w-0">
                    <GameLink game={g} className="block truncate font-semibold hover:text-accent hover:underline">
                      {g.title}
                    </GameLink>
                    <span className="block truncate text-xs text-muted">
                      {[genreShort(g.genre), g.developer, g.listedOn && `data from ${formatMonth(g.listedOn)}`].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </span>
              </th>
              <td className={`${cell} text-right font-semibold tabular-nums`}>{formatRating(g.rating)}</td>
              <td className={`${cell} text-right tabular-nums`}>{formatNumber(g.ratingCount)}</td>
              <td className={`${cell} text-right tabular-nums`}>{formatInstalls(g.installs)}</td>
              <td className={`${cell} text-right tabular-nums`}><GrowthText game={g} /></td>
              <td className={`${cell} text-right tabular-nums`}>{formatSize(g.sizeMb)}</td>
              <td className={cell}><PriceText game={g} /></td>
              <td className={cell}><Traits game={g} /></td>
              <td className={cell} title={TIER_INFO[g.monetizationTier].explanation}>{TIER_INFO[g.monetizationTier].short}</td>
              <td className={`${cell} tabular-nums`}>{formatDate(g.updated)}</td>
              <td className="pr-2"><SaveButton game={g} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
