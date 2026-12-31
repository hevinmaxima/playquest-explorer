'use client';

import { useState, type ReactNode } from 'react';
import { formatChange, formatCompact, formatDate, formatNumber, formatPercent } from '@/lib/format';
import type { TipKey } from '@/lib/tooltips';
import type { Game, GameDetail } from '@/lib/types';
import { InfoTip } from '../ui/InfoTip';
import { GrowthChart } from './GrowthChart';
import { Section } from './Section';
import { card, DemoNote, Fact } from './shared';
import type { Inspection } from './useInspection';

function Kpi({ label, tip, note, children }: { label: string; tip: TipKey; note?: string; children: ReactNode }) {
  return (
    <div className="bg-surface p-4">
      <dt className="flex items-center gap-1.5 text-[13px] text-muted">
        {label}
        <InfoTip tip={tip} label={label} />
      </dt>
      <dd className="mt-1 font-display text-xl font-semibold tabular-nums">
        {children}
        {note && <span className="block font-sans text-xs font-normal text-muted">{note}</span>}
      </dd>
    </div>
  );
}

function rankText(g: Game) {
  if (g.rankChange7d === null) return 'Not charted';
  return g.rankChange7d === 0 ? 'Unchanged' : `${g.rankChange7d > 0 ? '▲' : '▼'} ${Math.abs(g.rankChange7d)}`;
}

function Kpis({ game: g }: { game: Game }) {
  const compared = g.growthWindowDays > 0;
  const pending = g.growthSource === 'none' ? 'Not known yet' : 'After 2 days';
  const pace = compared && g.growthWindowDays < 7 ? `Pace of ${g.growthWindowDays} ${g.growthWindowDays === 1 ? 'day' : 'days'}` : undefined;
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-line sm:grid-cols-3 lg:grid-cols-5 [&>*:last-child:nth-child(odd)]:max-sm:col-span-2">
      <Kpi label="7-day downloads" tip="gain" note={pace}>{compared ? formatChange(g.installsGained7d) : pending}</Kpi>
      <Kpi label="Growth" tip="surge" note={pace}>{compared ? formatPercent(g.growthRate7d) : pending}</Kpi>
      <Kpi label="Daily average" tip="dailyAverage">{compared ? formatCompact(g.installsPerDayAvg) : pending}</Kpi>
      <Kpi label="Launch velocity" tip="launchVelocity" note={g.demoInstalls ? 'Demo figure' : undefined}>
        {g.launchVelocity === null ? 'Unknown' : `${formatCompact(g.launchVelocity)}/day`}
      </Kpi>
      <Kpi label="Chart rank" tip="rankChange">{compared ? rankText(g) : pending}</Kpi>
    </dl>
  );
}

function daysAgo(iso: string, today: number) {
  const days = Math.max(0, Math.floor((today - Date.parse(iso)) / 86_400_000));
  return days === 0 ? 'today' : `${formatNumber(days)} ${days === 1 ? 'day' : 'days'} ago`;
}

function Health({ game, detail, inspection }: { game: Game; detail: GameDetail | null; inspection: Inspection }) {
  const [today] = useState(() => Date.now());
  const rate = inspection.behavior?.sentiment?.developerReplyRatePct;
  const demo = inspection.behavior?.source === 'demo';
  return (
    <Section title="Live-ops & maintenance health" tip="health">
      <div className={card}>
        <dl className="-my-3 text-sm">
          <Fact label="Last updated" tip="updated">{game.updated ? `${formatDate(game.updated)}, ${daysAgo(game.updated, today)}` : 'Not listed'}</Fact>
          <Fact label="First released" tip="released">{game.released ? `${formatDate(game.released)}, ${daysAgo(game.released, today)}` : 'Not listed'}</Fact>
          <Fact label="Developer reply rate" tip="replyRate">
            {inspection.status === 'loading' ? (
              <span role="status" aria-label="Loading" className="skeleton inline-block h-4 w-16" />
            ) : rate === null || rate === undefined ? (
              'Not available'
            ) : (
              `${rate}% of recent reviews answered${demo ? ' (demo figure)' : ''}`
            )}
          </Fact>
          {detail && (
            <>
              <Fact label="Current version">{detail.version ?? 'Varies with device'}</Fact>
              <Fact label="Minimum Android" tip="minAndroid">{detail.minAndroid ? `Android ${detail.minAndroid} or newer` : 'Varies with device'}</Fact>
              <Fact label="What’s new">
                <span className="font-normal break-words whitespace-pre-line">{detail.changelog ?? 'The developer did not add notes for this version.'}</span>
              </Fact>
            </>
          )}
        </dl>
      </div>
    </Section>
  );
}

export function GrowthTab({ game, detail, inspection }: { game: Game; detail: GameDetail | null; inspection: Inspection }) {
  const history = detail?.installHistory ?? [];
  return (
    <>
      <Section title="Growth trajectory" tip="weeklyGrowth">
        <div className="space-y-4">
          {game.growthSource === 'demo' && (
            <DemoNote>The 7-day growth, chart rank and daily history are simulated. Set up the free daily snapshots (see the README) to measure them.</DemoNote>
          )}
          <Kpis game={game} />
          {history.length >= 2 ? (
            <GrowthChart history={history} demo={game.growthSource === 'demo'} />
          ) : (
            <p className={`${card} text-sm`}>
              {game.growthSource === 'none'
                ? 'Growth is not known yet. It takes two readings at least 3 days apart, by the collector or the free daily snapshots. To have a game read every day, add its id to data/watchlist.json.'
                : 'The chart appears once two daily snapshots exist.'}
            </p>
          )}
        </div>
      </Section>
      <Health game={game} detail={detail} inspection={inspection} />
    </>
  );
}
