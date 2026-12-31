'use client';

import clsx from 'clsx';
import { Radar as RadarIcon, RotateCcw, SearchX } from 'lucide-react';
import { formatChange, formatCompact, formatDate, formatInstalls, formatNumber, formatRating, formatRough, genreLabel, genreShort } from '@/lib/format';
import { isMeasured } from '@/lib/insights';
import { paceOf, RADAR_DAYS, RADAR_ROWS, type Radar } from '@/lib/radar';
import type { TipKey } from '@/lib/tooltips';
import { GENRES, type Game } from '@/lib/types';
import { useExplorer } from '../explorer/ExplorerContext';
import { DemoMark, GameLink, SaveButton } from '../game-grid/parts';
import { GameIcon } from '../ui/GameIcon';
import { InfoTip } from '../ui/InfoTip';
import { Message, secondaryButton } from '../ui/Message';
import { Pill } from '../ui/Pill';
import { ListNotice } from './ListNotice';
import { useRadar } from './useRadar';

const COLUMNS: { label: string; tip: TipKey }[] = [
  { label: 'Released', tip: 'released' },
  { label: 'Downloads', tip: 'exactInstalls' },
  { label: 'Downloads a day', tip: 'pace' },
  { label: 'New downloads', tip: 'radarGain' },
  { label: 'Speed', tip: 'acceleration' },
  { label: 'Rating', tip: 'radarRating' },
];
const cell = 'px-2.5 py-2.5 text-right whitespace-nowrap tabular-nums';
const Unknown = () => <span className="text-muted">Not known yet</span>;

function Speed({ value }: { value: number | null }) {
  if (value === null) return <Unknown />;
  if (value >= 1.2) return <span className="rounded-md bg-accent-soft px-1.5 py-0.5 font-semibold text-accent">▲ {value.toFixed(1)}×</span>;
  if (value <= 0.8) return <span className="rounded-md bg-raised px-1.5 py-0.5">▼ {value.toFixed(1)}×</span>;
  return <span>Steady</span>;
}

function Row({ game: g, asOf }: { game: Game; asOf: string }) {
  const measured = isMeasured(g, asOf);
  const age = g.daysSinceRelease ?? 0;
  const pace = paceOf(g, asOf);
  return (
    <tr className="group border-b last:border-b-0 hover:bg-raised">
      <th scope="row" className="sticky left-0 z-10 max-w-48 bg-surface px-3 py-2 text-left font-normal group-hover:bg-raised sm:max-w-72">
        <span className="flex items-center gap-3">
          <GameIcon src={g.icon} title={g.title} className="size-10" />
          <span className="min-w-0">
            <GameLink game={g} className="block truncate font-semibold hover:text-accent hover:underline">{g.title}</GameLink>
            <span className="block truncate text-xs text-muted">{genreShort(g.genre)} · {g.developer}</span>
          </span>
        </span>
      </th>
      <td className={cell} title={formatDate(g.released)}>{age === 0 ? 'Today' : `${age} ${age === 1 ? 'day' : 'days'} ago`}</td>
      <td className={cell}>{g.realInstalls !== null && !g.demoInstalls ? formatCompact(g.realInstalls) : g.installs > 0 ? formatInstalls(g.installs) : '0+'}</td>
      <td className={cell}>
        <span className="font-semibold">{pace > 0 ? formatCompact(Math.round(pace)) : measured ? '0' : '–'}</span>
        <span className="block text-xs text-muted">
          {measured ? 'measured' : g.demoInstalls ? <DemoMark /> : pace > 0 && 'since release'}
        </span>
      </td>
      <td className={cell}>
        {measured ? (
          <>
            {formatChange(g.installsPerDayAvg * g.growthWindowDays)}
            <span className="block text-xs text-muted">in {g.growthWindowDays} days</span>
          </>
        ) : (
          <Unknown />
        )}
      </td>
      <td className={cell}><Speed value={measured ? g.acceleration : null} /></td>
      <td className={cell}>{g.rating === null ? <span className="text-muted">Too new</span> : <>{formatRating(g.rating)} <span className="text-muted">({formatCompact(g.ratingCount)})</span></>}</td>
      <td className="pr-2"><SaveButton game={g} /></td>
    </tr>
  );
}

function Games({ radar: { rows, asOf } }: { radar: Radar }) {
  return (
    <div className="thin-scroll relative overflow-x-auto rounded-2xl border bg-surface">
      <table className="w-full text-sm">
        <caption className="sr-only">New games by downloads a day</caption>
        <thead className="border-b text-[13px]">
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-surface px-3 py-2.5 text-left font-semibold">Game</th>
            {COLUMNS.map((c) => (
              <th key={c.label} scope="col" className="px-2.5 py-2.5 font-semibold whitespace-nowrap">
                <span className="flex items-center justify-end gap-1.5">{c.label}<InfoTip tip={c.tip} label={c.label} /></span>
              </th>
            ))}
            <th scope="col" className="px-3"><span className="sr-only">Save</span></th>
          </tr>
        </thead>
        <tbody>{rows.map((g) => <Row key={g.appId} game={g} asOf={asOf} />)}</tbody>
      </table>
    </div>
  );
}

/** "1 in 8", because a small share is easier to picture that way. */
const oneIn = (share: number) => (share === 0 ? 'Almost none' : share >= 0.4 ? `${Math.round(share * 10)} in 10` : `1 in ${Math.round(1 / share)}`);

function Market({ market }: { market: Radar['market'] }) {
  const { app } = useExplorer();
  if (!app?.list) return null;
  return (
    <section aria-labelledby="market-title" className="mt-10">
      <h2 id="market-title" className="flex items-center gap-2 font-display text-xl font-semibold">
        How crowded is each genre? <InfoTip tip="market" label="these estimates" />
      </h2>
      {market && market.rows.length > 0 ? (
        <>
          <p className="mt-1 text-sm text-muted">Estimates from a random sample of Google Play, read around {formatDate(market.sampledAt)}. Genres with too few sampled games are left out.</p>
          <div className="thin-scroll mt-4 max-w-3xl overflow-x-auto rounded-2xl border bg-surface">
            <table className="w-full text-sm">
              <thead className="border-b text-[13px]">
                <tr>
                  <th scope="col" className="px-3 py-2.5 text-left font-semibold">Genre</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">New games a month</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-semibold">Reach 1,000 downloads</th>
                </tr>
              </thead>
              <tbody>
                {market.rows.map((r) => (
                  <tr key={r.genre ?? 'all'} className={clsx('border-b last:border-b-0', r.genre ? '[&>th]:font-normal' : 'font-semibold')}>
                    <th scope="row" className="px-3 py-2.5 text-left">{r.genre ? genreLabel(r.genre) : 'All genres'}</th>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">{formatRough(Math.max(0, r.perMonth[0]))} – {formatRough(r.perMonth[1])}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">{oneIn(r.reach)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted">These estimates appear once the collector has read its random sample, about 13,000 pages.</p>
      )}
    </section>
  );
}

export function RadarView() {
  const { app, radarQuery, actions } = useExplorer();
  const { days, genre } = radarQuery;
  const { radar, isStale, failed, retry } = useRadar(radarQuery, !!app?.collector?.running, app?.settings.country);
  return (
    <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6">
      <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
        <RadarIcon aria-hidden className="size-6 text-accent" /> Fresh Radar <InfoTip tip="radar" label="Fresh Radar" />
      </h2>
      <p className="mt-1 mb-5 text-muted">New games on Google Play, the ones that take off first.</p>
      <ListNotice />
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="group" aria-label="Released within" className="flex gap-1.5">
          {RADAR_DAYS.map((d) => <Pill key={d} active={days === d} onClick={() => actions.setRadar({ days: d })}>{d} days</Pill>)}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="font-medium">Genre</span>
          <select
            value={genre ?? ''}
            onChange={(e) => actions.setRadar({ genre: GENRES.find((g) => g.id === e.target.value)?.id ?? null })}
            className="h-9 rounded-lg border border-control bg-surface px-2.5"
          >
            <option value="">All genres</option>
            {GENRES.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </label>
        <p aria-live="polite" className="text-sm text-muted tabular-nums">
          {radar && !isStale && `${formatNumber(radar.total)} new ${radar.total === 1 ? 'game' : 'games'} known${radar.total > RADAR_ROWS ? `, showing the fastest ${RADAR_ROWS}` : ''}`}
        </p>
      </div>
      {radar ? (
        <div className={clsx('transition-opacity', isStale && 'opacity-60')}>
          {radar.rows.length > 0 ? (
            <Games radar={radar} />
          ) : (
            <Message icon={SearchX} title="No new games here yet">Try a longer period or all genres. Google’s list usually shows new games about a week after their release.</Message>
          )}
          <Market market={radar.market} />
        </div>
      ) : failed ? (
        <Message icon={RotateCcw} title="The new games didn’t load">
          <p>Check that PlayQuest is still running.</p>
          <button type="button" className={`${secondaryButton} mt-4`} onClick={retry}>Try again</button>
        </Message>
      ) : (
        <div role="status" aria-label="Loading" className="space-y-2">
          {Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton h-14 rounded-xl" />)}
        </div>
      )}
    </main>
  );
}
