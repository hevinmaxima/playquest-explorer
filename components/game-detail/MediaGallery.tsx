'use client';

import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { sizedImage } from '@/lib/format';
import type { GameDetail } from '@/lib/types';
import { Section } from './Section';

const overlayButton =
  'grid size-11 place-items-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-white';

function Trailer({ id, image, title }: { id: string; image: string | null; title: string }) {
  const [playing, setPlaying] = useState(false);
  const frame = 'h-64 aspect-video max-w-[85vw] shrink-0 overflow-hidden rounded-xl bg-raised';
  // YouTube is only contacted after an explicit click.
  if (playing)
    return (
      <iframe
        className={frame}
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
        title={`${title} trailer`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      />
    );
  return (
    <button type="button" onClick={() => setPlaying(true)} aria-label={`Play ${title} trailer on YouTube`} className={`${frame} group relative`}>
      {image && <img src={sizedImage(image, 'w720')} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />}
      <span className={`${overlayButton} absolute inset-0 m-auto size-14 group-hover:bg-black/80`}>
        <Play aria-hidden className="size-6 fill-current" />
      </span>
    </button>
  );
}

export function MediaGallery({ game }: { game: GameDetail }) {
  const [index, setIndex] = useState<number | null>(null);
  const shots = game.screenshots;
  if (shots.length === 0 && !game.trailerId) return null;
  const move = (by: number) => setIndex((i) => (i === null ? i : (i + by + shots.length) % shots.length));

  return (
    <Section title="Media">
      <ul className="thin-scroll -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 sm:-mx-8 sm:scroll-px-8 sm:px-8">
        {game.trailerId && (
          <li className="snap-start">
            <Trailer id={game.trailerId} image={game.trailerImage} title={game.title} />
          </li>
        )}
        {shots.map((src, i) => (
          <li key={src} className="shrink-0 snap-start">
            <button type="button" onClick={() => setIndex(i)} aria-label={`Enlarge screenshot ${i + 1} of ${shots.length}`} className="block cursor-zoom-in rounded-xl">
              <img
                src={sizedImage(src, 'h512')}
                alt={`${game.title} screenshot ${i + 1}`}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="h-64 w-auto min-w-28 rounded-xl bg-raised object-cover"
              />
            </button>
          </li>
        ))}
      </ul>

      <Dialog.Root open={index !== null} onOpenChange={(open) => !open && setIndex(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] animate-fade-in bg-black/90" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 outline-none"
            onClick={(e) => e.target === e.currentTarget && setIndex(null)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') move(1);
              if (e.key === 'ArrowLeft') move(-1);
            }}
          >
            <Dialog.Title className="sr-only">{game.title} screenshots</Dialog.Title>
            {index !== null && (
              <img
                src={sizedImage(shots[index]!, 'w1920-h1080')}
                alt={`${game.title} screenshot ${index + 1}`}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full rounded-lg object-contain"
              />
            )}
            <Dialog.Close aria-label="Close screenshot" className={`${overlayButton} absolute top-4 right-4`}>
              <X aria-hidden className="size-5" />
            </Dialog.Close>
            {shots.length > 1 && index !== null && (
              <>
                <button type="button" aria-label="Previous screenshot" onClick={() => move(-1)} className={`${overlayButton} absolute top-1/2 left-4 -translate-y-1/2`}>
                  <ChevronLeft aria-hidden className="size-6" />
                </button>
                <button type="button" aria-label="Next screenshot" onClick={() => move(1)} className={`${overlayButton} absolute top-1/2 right-4 -translate-y-1/2`}>
                  <ChevronRight aria-hidden className="size-6" />
                </button>
                <p aria-live="polite" className="absolute bottom-4 rounded-full bg-black/60 px-3 py-1 text-sm text-white tabular-nums">
                  {index + 1} / {shots.length}
                </p>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Section>
  );
}
