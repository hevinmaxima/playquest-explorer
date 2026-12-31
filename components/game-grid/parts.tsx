'use client';

import clsx from 'clsx';
import { Bookmark, Megaphone, ShoppingBag, Star, WifiOff } from 'lucide-react';
import type { ComponentProps } from 'react';
import { discountPercent, formatChange, formatCompact, formatPercent, formatPrice, formatRating } from '@/lib/format';
import { VIRAL_VELOCITY } from '@/lib/growth';
import type { Crumb } from '@/lib/trail';
import type { Game } from '@/lib/types';
import { useExplorer } from '../explorer/ExplorerContext';
import { toggleSaved } from '../explorer/useSaved';

export function SaveButton({ game, className }: { game: Game; className?: string }) {
  const saved = useExplorer().saved.has(game.appId);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Save ${game.title}`}
      onClick={() => toggleSaved(game.appId)}
      className={clsx(
        'grid size-9 shrink-0 place-items-center rounded-lg transition-colors hover:bg-raised',
        saved ? 'text-accent' : 'text-muted hover:text-ink',
        className,
      )}
    >
      <Bookmark aria-hidden className={clsx('size-[18px]', saved && 'fill-current')} />
    </button>
  );
}

/** A real link, so it can be copied or opened in a new tab; plain clicks open the sheet in place. */
export function GameLink({
  game,
  from,
  ...props
}: {
  game: Pick<Game, 'appId'>;
  /** The game whose details hold this link, so that the user can go back to it. */
  from?: Crumb;
} & Omit<ComponentProps<'a'>, 'href' | 'onClick'>) {
  const { gameHref, actions } = useExplorer();
  return (
    <a
      {...props}
      href={gameHref(game.appId)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        actions.openGame(game.appId, from);
      }}
    />
  );
}

export function RatingText({ game }: { game: Game }) {
  if (game.rating === null)
    return (
      <span className="text-muted tabular-nums">
        {game.listedOn && game.ratingCount > 0 ? `${formatCompact(game.ratingCount)} ratings` : 'Not rated yet'}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 tabular-nums">
      <span className="font-semibold">{formatRating(game.rating)}</span>
      <Star aria-label="stars" className="size-3.5 fill-star text-star" />
      <span className="text-muted">({formatCompact(game.ratingCount)})</span>
    </span>
  );
}

const pill = 'inline-flex items-center gap-1 rounded-md bg-accent-soft px-2 py-1 font-semibold whitespace-nowrap text-accent tabular-nums';
/** Simulated numbers are never shown without saying so. */
export const DemoMark = () => <span className="font-normal">demo</span>;

/** Only for games that stand out, so that most cards stay calm. */
export function VelocityPill({ game: g }: { game: Game }) {
  const note = (demo: boolean) => (demo ? ' Simulated demo figures.' : '');
  if (g.daysSinceRelease !== null && g.daysSinceRelease <= 30 && (g.launchVelocity ?? 0) >= VIRAL_VELOCITY)
    return (
      <span title={`Downloads per day since its release ${g.daysSinceRelease} days ago.${note(g.demoInstalls)}`} className={pill}>
        <span aria-hidden>🔥</span>
        {formatCompact(g.launchVelocity!)}/day
        {g.demoInstalls && <DemoMark />}
      </span>
    );
  if (!g.isBreakout && !(g.growthRate7d >= 10 && g.installsGained7d >= 1000)) return null;
  return (
    <span title={`New downloads in 7 days, ${formatPercent(g.growthRate7d)}.${note(g.growthSource === 'demo')}`} className={pill}>
      <span aria-hidden>{g.isBreakout ? '🔥' : '▲'}</span>
      {formatChange(g.installsGained7d)} / wk
      {g.growthSource === 'demo' && <DemoMark />}
    </span>
  );
}

export function GrowthText({ game: g }: { game: Game }) {
  if (g.growthSource === 'none') return <span className="text-muted">Not known yet</span>;
  if (g.growthWindowDays === 0) return <span className="text-muted">Since today</span>;
  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <span className="text-sm">{formatChange(g.installsGained7d)}</span>
      <span className={clsx('rounded-md px-1.5 py-0.5 font-semibold', g.growthRate7d >= 10 ? 'bg-accent-soft text-accent' : 'bg-raised')}>
        {formatPercent(g.growthRate7d)}
      </span>
      {g.growthSource === 'demo' && <span className="text-muted"><DemoMark /></span>}
    </span>
  );
}

export function PriceText({ game }: { game: Game }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
      <span className="font-semibold">{formatPrice(game.price, game.currency)}</span>
      {game.originalPrice !== null && (
        <>
          <s className="text-xs text-muted">
            <span className="sr-only">Regular price </span>
            {formatPrice(game.originalPrice, game.currency)}
          </s>
          <span className="text-xs font-semibold text-sale">−{discountPercent(game)}%</span>
        </>
      )}
    </span>
  );
}

const TRAITS = [
  { key: 'hasAds', icon: Megaphone, label: 'Ads', title: 'Contains ads' },
  { key: 'hasIap', icon: ShoppingBag, label: 'IAP', title: 'Offers in-app purchases' },
  { key: 'offline', icon: WifiOff, label: 'Offline', title: 'Playable offline' },
] as const;

/** Icon and word together, so the meaning never depends on recognising a symbol. */
export function Traits({ game }: { game: Game }) {
  return (
    <span className="flex items-center gap-2.5 text-xs text-muted">
      {TRAITS.filter((t) => game[t.key]).map(({ key, icon: Icon, label, title }) => (
        <span key={key} title={title} className="inline-flex items-center gap-1">
          <Icon aria-hidden className="size-3.5" />
          {label}
        </span>
      ))}
    </span>
  );
}
