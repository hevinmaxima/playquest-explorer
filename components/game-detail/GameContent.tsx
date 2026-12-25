'use client';

import { CircleAlert, SearchX } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useExplorer } from '../explorer/ExplorerContext';
import { GameLink, RatingText } from '../game-grid/parts';
import { GameIcon } from '../ui/GameIcon';
import { Message, primaryButton } from '../ui/Message';
import { DetailHeader } from './DetailHeader';
import { DetailTabs } from './DetailTabs';
import { MediaGallery } from './MediaGallery';
import { Metrics } from './Metrics';
import { RatingBreakdown } from './RatingBreakdown';
import { Reviews } from './Reviews';
import { Section } from './Section';
import { useGameDetail } from './useGameDetail';
import { useSimilar } from './useSimilar';

function DetailSkeleton() {
  return (
    <div role="status" aria-label="Loading details" className="space-y-8 pt-8">
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="skeleton h-64 w-36 shrink-0" />
        ))}
      </div>
      <div className="skeleton h-40" />
      <div className="skeleton h-56" />
    </div>
  );
}

export function GameContent({ appId }: { appId: string }) {
  const { items, actions } = useExplorer();
  const { result, retry } = useGameDetail(appId);
  const similar = useSimilar(appId, result.status !== 'loading');
  const detail = result.status === 'ready' ? result.detail : null;
  // The catalog entry fills the header instantly while the rest loads.
  const game = detail ?? items.find((g) => g.appId === appId);

  if (result.status === 'missing' || (result.status === 'error' && !game)) {
    const missing = result.status === 'missing';
    return (
      <div className="flex-1 overflow-y-auto">
        <Dialog.Title className="sr-only">{missing ? 'Game not found' : 'Game unavailable'}</Dialog.Title>
        <Message
          icon={missing ? SearchX : CircleAlert}
          title={missing ? 'This game isn’t available here' : 'This game couldn’t be loaded'}
        >
          <p>{missing ? 'The link may be wrong, or the game may have left Google Play.' : 'Check your connection, then try again.'}</p>
          <button type="button" className={`${primaryButton} mt-5`} onClick={missing ? actions.closeGame : retry}>
            {missing ? 'Browse all games' : 'Try again'}
          </button>
        </Message>
      </div>
    );
  }

  return (
    <div className="thin-scroll relative flex-1 animate-fade-in overflow-y-auto overscroll-contain px-4 pt-6 pb-12 sm:px-8">
      {game ? (
        <>
          <DetailHeader game={game} />
          <Metrics game={game} />
        </>
      ) : (
        <>
          <Dialog.Title className="sr-only">Loading game</Dialog.Title>
          <div className="skeleton h-28" />
        </>
      )}

      {result.status === 'loading' && <DetailSkeleton />}
      {result.status === 'error' && (
        <Message icon={CircleAlert} title="The full details couldn’t be loaded">
          <button type="button" className={`${primaryButton} mt-3`} onClick={retry}>
            Try again
          </button>
        </Message>
      )}
      {detail && (
        <>
          <MediaGallery game={detail} />
          <RatingBreakdown game={detail} />
          <DetailTabs game={detail} />
          <Reviews reviews={detail.reviews} />
        </>
      )}

      {similar.length > 0 && (
        <Section title="Similar games" tip="similar">
          <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3">
            {similar.map((g) => (
              <li key={g.appId}>
                <GameLink
                  game={g}
                  className="flex h-full items-center gap-3 rounded-xl border bg-surface p-3 transition-colors hover:border-control hover:bg-raised"
                >
                  <GameIcon src={g.icon} title={g.title} className="size-12" />
                  <span className="min-w-0 text-[13px]">
                    <span className="line-clamp-2 text-sm leading-snug font-semibold">{g.title}</span>
                    <RatingText game={g} />
                  </span>
                </GameLink>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
