'use client';

import { ExternalLink } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { genreLabel, playStoreUrl } from '@/lib/format';
import type { Game } from '@/lib/types';
import { useExplorer } from '../explorer/ExplorerContext';
import { PriceText, SaveButton } from '../game-grid/parts';
import { GameIcon } from '../ui/GameIcon';
import { primaryButton } from '../ui/Message';

export function DetailHeader({ game }: { game: Game }) {
  const { actions } = useExplorer();
  return (
    <div className="flex flex-col gap-5 sm:flex-row">
      <div className="flex min-w-0 flex-1 gap-4 sm:gap-5">
        <GameIcon src={game.icon} title={game.title} className="size-20 sm:size-28" />
        <div className="min-w-0">
          <Dialog.Title className="font-display text-2xl leading-tight font-bold text-balance sm:text-3xl">
            {game.title}
          </Dialog.Title>
          {game.developer && <button
            type="button"
            title={`Show all games by ${game.developer}`}
            onClick={() => actions.showDeveloper(game.developer)}
            className="mt-1 text-left font-medium text-accent underline-offset-4 hover:underline"
          >
            {game.developer}
          </button>}
          <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs font-medium">
            <span className="rounded-md bg-raised px-2 py-1">{genreLabel(game.genre)}</span>
            <span className="rounded-md bg-raised px-2 py-1">
              {game.contentRating === 'Unrated' ? 'No content rating' : `Rated ${game.contentRating}`}
            </span>
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
        <span className="text-lg"><PriceText game={game} /></span>
        <div className="ml-auto flex items-center gap-1">
          <SaveButton game={game} />
          <a href={playStoreUrl(game.appId)} target="_blank" rel="noopener noreferrer" className={primaryButton}>
            Open on Google Play Store
            <ExternalLink aria-hidden className="size-4" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      </div>
    </div>
  );
}
