'use client';

import clsx from 'clsx';
import { Bookmark, Megaphone, ShoppingBag, Star, WifiOff } from 'lucide-react';
import type { ComponentProps } from 'react';
import { discountPercent, formatCompact, formatPrice, formatRating } from '@/lib/format';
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
export function GameLink({ game, ...props }: { game: Game } & Omit<ComponentProps<'a'>, 'href' | 'onClick'>) {
  const { gameHref, actions } = useExplorer();
  return (
    <a
      {...props}
      href={gameHref(game.appId)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        actions.openGame(game.appId);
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
