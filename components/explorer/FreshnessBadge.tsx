'use client';

import clsx from 'clsx';
import { DatabaseZap, FlaskConical } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatAgo, formatNumber } from '@/lib/format';
import { TIPS } from '@/lib/tooltips';
import type { CatalogStatus } from '@/lib/types';
import { Tip } from '../ui/InfoTip';
import { useExplorer } from './ExplorerContext';

const EXPLANATION: Record<CatalogStatus['kind'], string> = {
  daily: TIPS.freshDaily,
  seed: TIPS.freshSeed,
  library: TIPS.freshLibrary,
  charts: TIPS.freshCharts,
};

function describe({ kind, games, updatedAt }: CatalogStatus, now: number) {
  const count = `${formatNumber(games)} ${games === 1 ? 'game' : 'games'}`;
  if (kind === 'seed') return `Demo Seed Mode • ${count}`;
  const age = updatedAt ? `Updated ${formatAgo(updatedAt, now)}` : 'Local library';
  return `${age} • ${kind === 'daily' ? `Tracking ${count}` : count}`;
}

/** Says where the numbers on the page come from and how old they are. */
export function FreshnessBadge() {
  const catalog = useExplorer().app?.catalog;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  if (!catalog) return null;
  const text = describe(catalog, now);
  const Icon = catalog.kind === 'seed' ? FlaskConical : DatabaseZap;
  return (
    <Tip
      label={`${text}. About this data`}
      content={
        <>
          <span className="block font-semibold">{text}</span>
          <span className="mt-1 block">{EXPLANATION[catalog.kind]}</span>
        </>
      }
      className={clsx(
        'inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors hover:bg-raised',
        catalog.kind === 'daily' ? 'text-accent' : 'text-muted',
      )}
    >
      <Icon aria-hidden className="size-4" />
      <span className="tabular-nums max-xl:hidden">{text}</span>
    </Tip>
  );
}
