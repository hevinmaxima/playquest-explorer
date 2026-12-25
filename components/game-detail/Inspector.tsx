'use client';

import { Tabs } from 'radix-ui';
import { useRef } from 'react';
import type { Game, GameDetail } from '@/lib/types';
import { GrowthTab } from './GrowthTab';
import { MonetizationTab } from './MonetizationTab';
import { OverviewTab } from './OverviewTab';
import { PrivacyTab } from './PrivacyTab';
import type { Inspection } from './useInspection';

export interface InspectorProps {
  game: Game;
  /** Null when the full store page could not be read; each tab then shows what is known. */
  detail: GameDetail | null;
  inspection: Inspection;
  onRetry: () => void;
}

const TABS = [
  { id: 'overview', label: 'Overview & Gameplay', content: OverviewTab },
  { id: 'money', label: 'Monetization & Players', content: MonetizationTab },
  { id: 'growth', label: 'Growth & Health', content: GrowthTab },
  { id: 'privacy', label: 'Privacy & Device', content: PrivacyTab },
];

export function Inspector(props: InspectorProps) {
  const root = useRef<HTMLDivElement>(null);
  /** From far down one tab, the next one should start at its beginning. */
  const toStart = () => {
    const parent = root.current?.parentElement;
    if (root.current && parent && root.current.getBoundingClientRect().top < parent.getBoundingClientRect().top)
      root.current.scrollIntoView({ block: 'start' });
  };
  return (
    <Tabs.Root ref={root} defaultValue="overview" onValueChange={toStart} className="mt-6">
      <Tabs.List
        aria-label="Game behavior"
        // The scroll area has 1.5rem of padding, which sticky positions would otherwise respect.
        className="sticky -top-6 z-20 -mx-4 flex gap-1 overflow-x-auto border-b bg-bg px-4 [scrollbar-width:none] sm:-mx-8 sm:px-8"
      >
        {TABS.map((t) => (
          <Tabs.Trigger
            key={t.id}
            value={t.id}
            className="-mb-px border-b-2 border-transparent px-3 py-3 text-sm font-semibold whitespace-nowrap text-muted -outline-offset-2 hover:text-ink data-[state=active]:border-accent data-[state=active]:text-ink"
          >
            {t.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {TABS.map(({ id, content: Content }) => (
        <Tabs.Content key={id} value={id} className="outline-offset-4">
          <Content {...props} />
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
