'use client';

import { CircleAlert, SearchX } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useExplorer } from '../explorer/ExplorerContext';
import { Message, primaryButton } from '../ui/Message';
import { DetailHeader } from './DetailHeader';
import { Ecosystem } from './Ecosystem';
import { Inspector } from './Inspector';
import { Unavailable } from './shared';
import { useGameDetail } from './useGameDetail';
import { useInspection } from './useInspection';
import { useRelated } from './useRelated';
import { Verdicts } from './Verdicts';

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
  const related = useRelated(appId, result.status !== 'loading');
  const { inspection, retryInspection } = useInspection(appId);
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
          <Verdicts game={game} detail={detail} behavior={inspection.behavior} />
        </>
      ) : (
        <>
          <Dialog.Title className="sr-only">Loading game</Dialog.Title>
          <div className="skeleton h-28" />
        </>
      )}

      {result.status === 'loading' && <DetailSkeleton />}
      {result.status === 'error' && (
        <div className="pt-6">
          <Unavailable onRetry={retry}>The full store page couldn’t be loaded. Below is what your catalog knows.</Unavailable>
        </div>
      )}
      {game && result.status !== 'loading' && (
        <>
          <Inspector game={game} detail={detail} inspection={inspection} onRetry={retryInspection} />
          <Ecosystem game={game} related={related} behavior={inspection.behavior} loading={inspection.status === 'loading' && !related} />
        </>
      )}
    </div>
  );
}
