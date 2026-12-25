'use client';

import { useState } from 'react';
import type { Game, GameDetail } from '@/lib/types';
import { secondaryButton } from '../ui/Message';
import { MediaGallery } from './MediaGallery';
import { Metrics } from './Metrics';
import { Section } from './Section';

const COLLAPSED_LENGTH = 600;

function Description({ text: full }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = full.length > COLLAPSED_LENGTH;
  const text = expanded || !long ? full : `${full.slice(0, COLLAPSED_LENGTH).trimEnd()}…`;
  return (
    <>
      <p className="max-w-prose leading-relaxed break-words whitespace-pre-line">{text || 'No description provided.'}</p>
      {long && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className={`${secondaryButton} mt-4`}>
          {expanded ? 'Show less' : 'Read full description'}
        </button>
      )}
    </>
  );
}

function GameplayDNA({ game }: { game: Game }) {
  const has = new Set(game.gameplayDNA.map((d) => d.toLowerCase()));
  const otherTags = game.tags.filter((t) => !has.has(t.toLowerCase()));
  if (has.size === 0 && otherTags.length === 0) return null;
  return (
    <Section title="Gameplay DNA" tip="dna">
      {has.size > 0 && (
        <ul aria-label="Core mechanics" className="flex flex-wrap gap-2">
          {game.gameplayDNA.map((d) => (
            <li key={d} className="rounded-full bg-accent-soft px-3 py-1.5 text-[13px] font-semibold text-accent">{d}</li>
          ))}
        </ul>
      )}
      {otherTags.length > 0 && (
        <ul aria-label="Store tags" className="mt-3 flex flex-wrap gap-1.5">
          {otherTags.map((t) => (
            <li key={t} className="rounded-md bg-raised px-2.5 py-1 text-[13px]">{t}</li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function OverviewTab({ game, detail }: { game: Game; detail: GameDetail | null }) {
  return (
    <>
      <Metrics game={game} />
      {detail && <MediaGallery game={detail} />}
      <GameplayDNA game={game} />
      <Section title="About this game">
        <Description text={detail?.description || game.summary} />
        {detail?.contentRatingReason && (
          <p className="mt-4 text-sm text-muted">
            Rated {game.contentRating}: {detail.contentRatingReason}
          </p>
        )}
        {detail?.developerWebsite && (
          <a href={detail.developerWebsite} target="_blank" rel="noopener noreferrer nofollow" className="mt-4 inline-block text-sm font-medium text-accent underline underline-offset-4">
            Developer website
          </a>
        )}
      </Section>
    </>
  );
}
