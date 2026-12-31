'use client';

import clsx from 'clsx';
import { ArrowDown, ArrowUp, Minus, Star } from 'lucide-react';
import { SIGNAL_INFO } from '@/lib/behavior';
import { formatPrice } from '@/lib/format';
import { ceilingExplanation, TIER_INFO } from '@/lib/monetization';
import { SIGNALS, type Game, type GameDetail, type SentimentAnalysis, type Signal } from '@/lib/types';
import { DRIFT_WARNING } from '@/lib/verdicts';
import { RatingBreakdown } from './RatingBreakdown';
import { Reviews } from './Reviews';
import { Section } from './Section';
import { card, DemoNote, Fact, Skeleton, Unavailable } from './shared';
import type { Inspection } from './useInspection';

function Score({ label, value, note }: { label: string; value: number | null; note: string }) {
  return (
    <div>
      <p className="text-[13px] text-muted">{label}</p>
      <p className="mt-1 flex items-center gap-1.5 font-display text-4xl font-bold tabular-nums">
        {value === null ? '–' : value.toFixed(1)}
        <Star aria-label="stars" className="size-6 fill-star text-star" />
      </p>
      <p className="mt-1 text-[13px] text-muted">{note}</p>
    </div>
  );
}

function verdictOf(drift: number) {
  if (drift <= DRIFT_WARNING) return 'Recent players are clearly less happy. Check the newest reviews for a bad update or new paywalls.';
  if (drift < 0) return 'Below the all-time rating. A few tenths are normal, because people who write a review are stricter than those who only tap stars.';
  if (drift === 0) return 'Recent players agree with the all-time rating.';
  return 'Recent players like it better than the all-time rating suggests.';
}

function ScoreDrift({ game, sentiment }: { game: Game; sentiment: SentimentAnalysis }) {
  const drift = sentiment.scoreDrift;
  const Icon = !drift ? Minus : drift < 0 ? ArrowDown : ArrowUp;
  return (
    <Section title="Lifetime vs. recent score" tip="drift">
      <div className={card}>
        <div className="flex flex-wrap items-center gap-x-10 gap-y-5">
          <Score label="All-time rating" value={game.rating} note="Everyone who ever rated it" />
          <Score label="Recent reviews" value={sentiment.recentAverageScore} note={`Average of the ${sentiment.sampleSize} newest`} />
          {drift !== null && (
            <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-semibold tabular-nums', drift < 0 ? 'bg-sale-soft text-sale' : drift > 0 ? 'bg-accent-soft text-accent' : 'bg-raised')}>
              <Icon aria-hidden className="size-4" />
              {drift > 0 ? '+' : drift < 0 ? '−' : ''}
              {Math.abs(drift).toFixed(1)} stars
            </span>
          )}
        </div>
        {drift !== null && <p className="mt-4 text-sm">{verdictOf(drift)}</p>}
      </div>
    </Section>
  );
}

function Meter({ signal, share }: { signal: Signal; share: number }) {
  const { label, good } = SIGNAL_INFO[signal];
  return (
    <li>
      <div className="mb-1 flex justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="font-semibold tabular-nums">{share}%</span>
      </div>
      <div role="meter" aria-label={label} aria-valuenow={share} aria-valuemin={0} aria-valuemax={100} aria-valuetext={`${share}% of recent reviews`} className="h-2.5 overflow-hidden rounded-full bg-raised">
        <div className={clsx('h-full rounded-r', good ? 'bg-accent' : 'bg-sale')} style={{ width: `${share}%` }} />
      </div>
    </li>
  );
}

function SignalMeters({ sentiment }: { sentiment: SentimentAnalysis }) {
  const group = (good: boolean) => SIGNALS.filter((s) => SIGNAL_INFO[s].good === good);
  return (
    <Section title="What recent players mention" tip="signals">
      <div className={`${card} grid gap-x-10 gap-y-6 sm:grid-cols-2`}>
        {[false, true].map((good) => (
          <div key={String(good)}>
            <h4 className="mb-3 text-[13px] font-medium text-muted">{good ? 'Praise' : 'Complaints'}</h4>
            <ul className="space-y-3.5">
              {group(good).map((s) => (
                <Meter key={s} signal={s} share={sentiment.behaviorFlags[s]} />
              ))}
            </ul>
          </div>
        ))}
        <p className="text-[13px] text-muted sm:col-span-2">Share of the {sentiment.sampleSize} newest reviews that mention each topic.</p>
      </div>
    </Section>
  );
}

function Teardown({ game }: { game: Game }) {
  return (
    <Section title="How it makes money" tip="tier">
      <div className={card}>
        <p className="font-display text-lg font-semibold">{game.monetizationTier}</p>
        <p className="mt-0.5 text-sm text-muted">{TIER_INFO[game.monetizationTier].explanation}</p>
        <dl className="mt-3 border-t text-sm">
          <Fact label="Price" tip="price">{formatPrice(game.price, game.currency)}</Fact>
          <Fact label="Ads" tip="ads">{game.hasAds ? 'Contains ads' : 'No ads declared'}</Fact>
          <Fact label="In-app purchases" tip="iap">
            {game.hasIap ? (game.iapRange ? `${game.iapRange} per item` : 'Yes, price range not listed') : 'None'}
            <span className="mt-0.5 block font-normal text-muted">{ceilingExplanation(game)}</span>
          </Fact>
          <Fact label="Google Play Pass" tip="playPass">{game.playPass ? 'Included' : 'Not included'}</Fact>
        </dl>
      </div>
    </Section>
  );
}

export function MonetizationTab({ game, detail, inspection, onRetry }: { game: Game; detail: GameDetail | null; inspection: Inspection; onRetry: () => void }) {
  const { status, behavior } = inspection;
  const sentiment = behavior?.sentiment ?? null;
  const reviews = behavior?.reviews.length ? behavior.reviews : (detail?.reviews ?? []);
  return (
    <>
      {status === 'loading' && <Skeleton label="Reading recent reviews" heights={['h-40', 'h-56']} />}
      {behavior?.source === 'demo' && (
        <div className="pt-6">
          <DemoNote>Google Play is out of reach, so the recent score and the topic shares below are simulated.</DemoNote>
        </div>
      )}
      {(status === 'error' || (behavior && !sentiment)) && (
        <div className="pt-6">
          <Unavailable onRetry={onRetry}>The newest reviews couldn’t be read right now.</Unavailable>
        </div>
      )}
      {sentiment && sentiment.sampleSize > 0 && (
        <>
          <ScoreDrift game={game} sentiment={sentiment} />
          <SignalMeters sentiment={sentiment} />
        </>
      )}
      {sentiment?.sampleSize === 0 && <p className="pt-6 text-muted">Nobody has written a review in this country yet.</p>}
      {detail && <RatingBreakdown game={detail} />}
      <Teardown game={game} />
      {status !== 'loading' && <Reviews reviews={reviews} />}
    </>
  );
}
