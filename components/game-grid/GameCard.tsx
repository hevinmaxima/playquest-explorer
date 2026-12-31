'use client';

import { Award, Download } from 'lucide-react';
import { INSIGHT_IDS } from '@/lib/insights';
import { formatInstalls, formatMonth, genreShort } from '@/lib/format';
import type { Game } from '@/lib/types';
import { useExplorer } from '../explorer/ExplorerContext';
import { GameIcon } from '../ui/GameIcon';
import { GameLink, PriceText, RatingText, SaveButton, Traits, VelocityPill } from './parts';

/** Why a game is in the list, while a filter that judges games is on. */
function Reasons({ game }: { game: Game }) {
  const { filters } = useExplorer();
  const shown = (game.insights ?? []).filter(({ id }) => INSIGHT_IDS.includes(id) && filters[id]);
  if (shown.length === 0) return null;
  const reasons = [...new Set(shown.flatMap((i) => i.reasons))];
  return (
    <ul aria-label="Why it is listed" className="mb-3 list-disc space-y-0.5 pl-4 text-[13px]">
      {reasons.map((r) => <li key={r}>{r}</li>)}
    </ul>
  );
}

export function GameCard({ game }: { game: Game }) {
  return (
    <article className="relative flex flex-col rounded-2xl border bg-surface p-4 transition-[border-color,box-shadow] duration-150 [contain-intrinsic-size:auto_190px] hover:border-control hover:shadow-md">
      <div className="flex gap-3">
        <GameIcon src={game.icon} title={game.title} className="size-16" />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 leading-snug font-semibold">
            {/* The link covers the whole card; the save button sits above it. */}
            <GameLink game={game} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-accent">
              {game.title}
            </GameLink>
          </h3>
          <p className="truncate text-[13px] text-muted">{game.developer}</p>
        </div>
        <SaveButton game={game} className="relative z-10 -mt-1.5 -mr-1.5" />
      </div>
      <div className="mt-3 mb-3 flex flex-wrap items-center gap-1.5 text-xs font-medium">
        <span className="rounded-md bg-raised px-2 py-1">{genreShort(game.genre)}</span>
        <VelocityPill game={game} />
        {game.listedOn && (
          <span title="This game’s own page has not been read yet" className="rounded-md px-1 py-1 text-muted">
            Data from {formatMonth(game.listedOn)}
          </span>
        )}
        {game.editorsChoice && (
          <span className="inline-flex items-center gap-1 rounded-md bg-accent-soft px-2 py-1 text-accent">
            <Award aria-hidden className="size-3.5" />
            Editor’s Choice
          </span>
        )}
      </div>
      <Reasons game={game} />
      <div className="mt-auto flex items-center justify-between gap-2 text-sm">
        <RatingText game={game} />
        <span className="inline-flex items-center gap-1 tabular-nums">
          <Download aria-hidden className="size-3.5 text-muted" />
          {formatInstalls(game.installs)}
          <span className="sr-only">downloads</span>
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3 text-sm">
        <PriceText game={game} />
        <Traits game={game} />
      </div>
    </article>
  );
}
