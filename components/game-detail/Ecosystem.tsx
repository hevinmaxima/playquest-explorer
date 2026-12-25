'use client';

import { Star } from 'lucide-react';
import { Switch, Tabs } from 'radix-ui';
import { useId, useState } from 'react';
import { comparisons } from '@/lib/compare';
import { formatCompact, formatNumber } from '@/lib/format';
import type { TipKey } from '@/lib/tooltips';
import type { DeepBehavior, Game, RelatedGame, RelatedGames } from '@/lib/types';
import { GameLink } from '../game-grid/parts';
import { GameIcon } from '../ui/GameIcon';
import { InfoTip } from '../ui/InfoTip';
import { Section } from './Section';

const LIMIT = 12;
/** Leaves room for matches from our own catalog. */
const FROM_GOOGLE = 8;

function merge(current: Game, ...lists: RelatedGame[][]): RelatedGame[] {
  const seen = new Set([current.appId]);
  return lists.flat().filter((g) => !seen.has(g.appId) && seen.add(g.appId));
}

function RelatedCard({ current, game }: { current: Game; game: RelatedGame }) {
  return (
    <GameLink
      game={game}
      from={{ appId: current.appId, title: current.title }}
      className="flex h-full flex-col gap-2.5 rounded-xl border bg-surface p-3 transition-colors hover:border-control hover:bg-raised"
    >
      <span className="flex items-center gap-3">
        <GameIcon src={game.icon} title={game.title} className="size-12" />
        <span className="min-w-0 text-[13px]">
          <span className="line-clamp-2 text-sm leading-snug font-semibold">{game.title}</span>
          <span className="inline-flex items-center gap-1 text-muted tabular-nums">
            {game.rating === null ? 'Not rated yet' : game.rating.toFixed(1)}
            {game.rating !== null && <Star aria-label="stars" className="size-3.5 fill-star text-star" />}
            {!!game.installs && <span>· {formatCompact(game.installs)}+</span>}
          </span>
        </span>
      </span>
      <span className="flex flex-wrap gap-1 empty:hidden">
        {comparisons(current, game).map((pill) => (
          <span key={pill} className="rounded-md bg-accent-soft px-1.5 py-0.5 text-xs font-semibold text-accent">{pill}</span>
        ))}
      </span>
    </GameLink>
  );
}

function Grid({ current, games, empty }: { current: Game; games: RelatedGame[]; empty: string }) {
  if (games.length === 0) return <p className="text-muted">{empty}</p>;
  return (
    <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3">
      {games.map((g) => (
        <li key={g.appId}>
          <RelatedCard current={current} game={g} />
        </li>
      ))}
    </ul>
  );
}

function StudioSummary({ current, games }: { current: Game; games: RelatedGame[] }) {
  const all: RelatedGame[] = [current, ...games];
  const rated = all.flatMap((g) => g.rating ?? []);
  // Games we only know from Google's list come without a download count.
  const counted = all.filter((g) => g.installs !== undefined);
  const facts = [
    ['Games found', formatNumber(all.length)],
    ['Average rating', rated.length ? `${(rated.reduce((a, b) => a + b, 0) / rated.length).toFixed(1)} ★` : '–'],
    [`Combined downloads${counted.length < all.length ? ` (${counted.length} of ${all.length} known)` : ''}`, `${formatCompact(counted.reduce((sum, g) => sum + g.installs!, 0))}+`],
  ];
  return (
    <dl className="mb-4 flex flex-wrap gap-x-8 gap-y-2 rounded-xl border bg-surface px-4 py-3 text-sm">
      {facts.map(([label, value]) => (
        <div key={label} className="flex items-baseline gap-2">
          <dt className="text-muted">{label}</dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const TABS: { id: string; label: string; tip: TipKey }[] = [
  { id: 'gameplay', label: 'Same Gameplay', tip: 'sameGameplay' },
  { id: 'ecosystem', label: 'Same Ecosystem', tip: 'sameEcosystem' },
  { id: 'studio', label: 'Same Studio', tip: 'sameStudio' },
];

export function Ecosystem({ game, related, behavior, loading }: { game: Game; related: RelatedGames | null; behavior: DeepBehavior | null; loading: boolean }) {
  const [tab, setTab] = useState('gameplay');
  const [fairer, setFairer] = useState(false);
  const switchId = useId();
  if (loading)
    return (
      <div role="status" aria-label="Looking for related games" className="grid grid-cols-2 gap-3 pt-12 md:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-24" />)}
      </div>
    );
  const gameplay = merge(game, behavior?.sameGameplay.slice(0, FROM_GOOGLE) ?? [], related?.gameplay ?? []).slice(0, LIMIT);
  const studio = merge(game, behavior?.sameDeveloper ?? [], related?.studio ?? []);
  const active = TABS.find((t) => t.id === tab)!;
  return (
    <Section title="Related games" tip="related">
      <Tabs.Root value={tab} onValueChange={setTab}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Tabs.List aria-label="Kinds of related games" className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-raised p-1 [scrollbar-width:none]">
            {TABS.map((t) => (
              <Tabs.Trigger
                key={t.id}
                value={t.id}
                className="rounded-lg px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-muted -outline-offset-2 hover:text-ink data-[state=active]:bg-surface data-[state=active]:text-ink data-[state=active]:shadow-sm"
              >
                {t.label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <InfoTip tip={active.tip} label={active.label} />
        </div>
        <Tabs.Content value="gameplay">
          <Grid current={game} games={gameplay} empty="No games with similar gameplay were found." />
        </Tabs.Content>
        <Tabs.Content value="ecosystem">
          <div className="mb-4 flex items-center gap-2 text-sm">
            <Switch.Root
              id={switchId}
              checked={fairer}
              onCheckedChange={setFairer}
              className="h-[22px] w-10 shrink-0 rounded-full bg-control p-0.5 transition-colors data-[state=checked]:bg-accent"
            >
              <Switch.Thumb className="block size-[18px] rounded-full bg-surface shadow-sm transition-transform data-[state=checked]:translate-x-[18px]" />
            </Switch.Root>
            <label htmlFor={switchId} className="cursor-pointer font-medium">Show Fairer Alternatives</label>
            <InfoTip tip="fairer" label="fairer alternatives" />
          </div>
          <Grid
            current={game}
            games={(fairer ? related?.fairer : related?.ecosystem) ?? []}
            empty={fairer ? 'Nothing in the catalog is rated higher and also fairer. That speaks for this game.' : 'No other game of this genre in the catalog works the same way.'}
          />
        </Tabs.Content>
        <Tabs.Content value="studio">
          <StudioSummary current={game} games={studio} />
          <Grid current={game} games={studio} empty="No other games by this studio were found." />
        </Tabs.Content>
      </Tabs.Root>
    </Section>
  );
}
