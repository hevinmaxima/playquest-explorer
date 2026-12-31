'use client';

import clsx from 'clsx';
import { ArrowDown, ArrowUp, ChartNoAxesCombined, DoorOpen, RotateCcw, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { COMPLAINTS, PRAISE, type Complaint, type Topic } from '@/lib/voice';
import { formatChange, formatDate, formatNumber, formatRough } from '@/lib/format';
import type { MarketAnswer, MarketBy, MarketLine } from '@/lib/market';
import { playStoreService } from '@/lib/playStoreService';
import type { TipKey } from '@/lib/tooltips';
import type { Genre } from '@/lib/types';
import { useExplorer } from '../explorer/ExplorerContext';
import { InfoTip } from '../ui/InfoTip';
import { Message, secondaryButton } from '../ui/Message';
import { Pill } from '../ui/Pill';

/** Below this, holidays and single hits weigh too much. */
const TRUSTED_DAYS = 28;
const DAY = 86_400_000;

type Column = 'growth' | 'downloads' | 'rating' | 'unhappy' | 'topShare';
const COLUMNS: { id: Column; label: string; tip: TipKey }[] = [
  { id: 'growth', label: 'Typical growth', tip: 'marketGrowth' },
  { id: 'downloads', label: 'New downloads', tip: 'marketDownloads' },
  { id: 'rating', label: 'Typical rating', tip: 'marketRating' },
  { id: 'unhappy', label: 'Unhappy games', tip: 'marketUnhappy' },
  { id: 'topShare', label: 'Top 5 take', tip: 'marketTop' },
];
const COMPLAINT_IDS = Object.keys(COMPLAINTS) as Complaint[];

/** What stands out in a line, compared with all games together. */
const STANDS_OUT = 1.5;
/** Below this share, a handful of reviews would decide. */
const WORTH_MENTIONING = 0.005;
const standsOut = (l: MarketLine, all: MarketAnswer['voice'], topic: Topic) =>
  !!l.voice && !!all && l.voice.topics[topic] >= WORTH_MENTIONING && l.voice.topics[topic] >= all.topics[topic] * STANDS_OUT;

const share = (n: number) => `${Math.round(n * 100)}%`;
const points = (n: number) => `${(n * 100).toFixed(1)}%`;

function useMarket(by: MarketBy, country: string | undefined) {
  const key = `${country ?? ''}|${by}`;
  const [loaded, setLoaded] = useState<{ key: string; market: MarketAnswer } | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    playStoreService
      .getMarket(by, controller.signal)
      .then((market) => {
        if (controller.signal.aborted) return;
        setFailed(false);
        setLoaded({ key, market });
      })
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
  }, [key, by, version]);
  return {
    // Genres and styles are different lists, so an old one is never shown in place of the other.
    market: loaded?.key === key ? loaded.market : null,
    failed,
    retry: () => {
      setFailed(false);
      setVersion((v) => v + 1);
    },
  };
}

/** The two complaints that come up most, with the ones that are unusual for this kind of game first. */
function complaintsOf(l: MarketLine, all: MarketAnswer['voice']): string | null {
  if (!l.voice) return null;
  const { topics } = l.voice;
  const top = COMPLAINT_IDS.filter((t) => t !== 'quitting' && topics[t] >= WORTH_MENTIONING)
    .sort((a, b) => Number(standsOut(l, all, b)) - Number(standsOut(l, all, a)) || topics[b] - topics[a])
    .slice(0, 2);
  return top.length ? `Players complain about: ${top.map((t) => COMPLAINTS[t].toLowerCase()).join(', ')}` : null;
}

const GROUPS = [
  { label: 'Complaints', topics: COMPLAINTS, tone: 'bg-sale-soft text-sale' },
  { label: 'Praise', topics: PRAISE, tone: 'bg-accent-soft text-accent' },
] as const;

function Voices({ market, by }: { market: MarketAnswer; by: MarketBy }) {
  const all = market.voice;
  const lines = market.lines.filter((l) => l.voice);
  return (
    <section aria-labelledby="voices-title" className="mt-10">
      <h3 id="voices-title" className="flex items-center gap-2 font-display text-lg font-semibold">
        What players feel <InfoTip tip="voices" label="what players feel" />
      </h3>
      {!all || lines.length === 0 ? (
        <p className="mt-1 max-w-prose text-sm text-muted">
          The daily job counts what the newest reviews mention, about 215 games a day. This fills up over the first week; a {by === 'genre' ? 'genre' : 'style'} appears once 15 of its games were read.
        </p>
      ) : (
        <>
          <p className="mt-1 max-w-prose text-sm text-muted">
            Share of recent reviews that mention a topic, from {formatNumber(all.reviews)} reviews of {formatNumber(all.games)} games. Coloured cells stand out against all games together.
          </p>
          {GROUPS.map(({ label, topics, tone }) => (
            <div key={label} className="thin-scroll relative mt-4 overflow-x-auto rounded-2xl border bg-surface">
              <table className="w-full text-sm">
                <caption className="border-b px-3 py-2.5 text-left font-semibold">{label}</caption>
                <thead className="border-b text-[13px]">
                  <tr>
                    <th scope="col" className="sticky left-0 z-10 bg-surface px-3 py-2.5 text-left font-semibold">{by === 'genre' ? 'Genre' : 'Game style'}</th>
                    {Object.values(topics).map((t) => <th key={t} scope="col" className="min-w-24 px-3 py-2.5 text-right align-bottom font-semibold">{t}</th>)}
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  <tr className="border-b font-semibold">
                    <th scope="row" className="sticky left-0 z-10 bg-surface px-3 py-2 text-left">All games</th>
                    {(Object.keys(topics) as Topic[]).map((t) => <td key={t} className="px-3 py-2 text-right">{points(all.topics[t])}</td>)}
                  </tr>
                  {lines.map((l) => (
                    <tr key={l.id} className="border-b last:border-b-0">
                      <th scope="row" className="sticky left-0 z-10 bg-surface px-3 py-2 text-left font-normal whitespace-nowrap">{l.label}</th>
                      {(Object.keys(topics) as Topic[]).map((t) => {
                        const strong = standsOut(l, all, t);
                        return (
                          <td key={t} className="px-3 py-2 text-right">
                            <span className={clsx(strong && `rounded-md px-1.5 py-0.5 font-semibold ${tone}`)}>
                              {points(l.voice!.topics[t])}
                              {strong && <span className="sr-only">, stands out</span>}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </>
      )}
    </section>
  );
}

function Openings({ lines, all, onOpen }: { lines: MarketLine[]; all: MarketAnswer['voice']; onOpen: (l: MarketLine) => void }) {
  const open = lines.filter((l) => l.opening);
  return (
    <section aria-labelledby="openings-title" className="mb-8">
      <h3 id="openings-title" className="flex items-center gap-2 font-display text-lg font-semibold">
        Possible openings <InfoTip tip="opening" label="possible openings" />
      </h3>
      {open.length === 0 ? (
        <p className="mt-1 text-sm text-muted">Nothing grows faster than the rest, is rated lower and is still open to newcomers at the same time.</p>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {open.map((l) => (
            <li key={l.id} className="flex flex-col rounded-2xl border bg-surface p-4">
              <h4 className="flex items-center gap-2 font-semibold"><DoorOpen aria-hidden className="size-5 text-accent" />{l.label}</h4>
              <ul className="mt-2 mb-3 list-disc space-y-0.5 pl-5 text-sm">{[...l.opening!, complaintsOf(l, all)].map((r) => r && <li key={r}>{r}</li>)}</ul>
              <button type="button" className={`${secondaryButton} mt-auto self-start`} onClick={() => onOpen(l)}>See the disappointing games</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Table({ market, by, onOpen }: { market: MarketAnswer; by: MarketBy; onOpen: (l: MarketLine) => void }) {
  const [sort, setSort] = useState<{ by: Column; down: boolean }>({ by: 'growth', down: true });
  const lines = [...market.lines].sort((a, b) => ((b[sort.by] ?? 0) - (a[sort.by] ?? 0)) * (sort.down ? 1 : -1));
  const withNew = by === 'genre' && Object.keys(market.newGames).length > 0;
  const Arrow = sort.down ? ArrowDown : ArrowUp;
  const cell = 'px-3 py-2.5 text-right whitespace-nowrap tabular-nums';
  return (
    <div className="thin-scroll relative overflow-x-auto rounded-2xl border bg-surface">
      <table className="w-full text-sm">
        <caption className="sr-only">{by === 'genre' ? 'Genres' : 'Game styles'} compared</caption>
        <thead className="border-b text-[13px]">
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-surface px-3 py-2.5 text-left font-semibold">{by === 'genre' ? 'Genre' : 'Game style'}</th>
            <th scope="col" className="px-3 py-2.5 text-right font-semibold">Games</th>
            {COLUMNS.map((c) => (
              <th key={c.id} scope="col" aria-sort={sort.by === c.id ? (sort.down ? 'descending' : 'ascending') : undefined} className="px-3 py-2.5 font-semibold whitespace-nowrap">
                <span className="flex items-center justify-end gap-1.5">
                  <button type="button" className="inline-flex items-center gap-1 rounded hover:text-accent" onClick={() => setSort({ by: c.id, down: sort.by === c.id ? !sort.down : true })}>
                    {c.label}
                    {sort.by === c.id && <Arrow aria-hidden className="size-3.5" />}
                  </button>
                  <InfoTip tip={c.tip} label={c.label} />
                </span>
              </th>
            ))}
            {withNew && (
              <th scope="col" className="px-3 py-2.5 font-semibold whitespace-nowrap">
                <span className="flex items-center justify-end gap-1.5">New games a month <InfoTip tip="market" label="new games a month" /></span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => {
            const made = market.newGames[l.id as Genre];
            return (
              <tr key={l.id} className="group border-b last:border-b-0 hover:bg-raised">
                <th scope="row" className="sticky left-0 z-10 bg-surface px-3 py-2.5 text-left font-semibold group-hover:bg-raised">
                  <button type="button" className="rounded text-left hover:text-accent hover:underline" onClick={() => onOpen(l)}>{l.label}</button>
                  {l.opening && <span title={l.opening.join('. ')} className="ml-2 rounded-md bg-accent-soft px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-accent">Possible opening</span>}
                </th>
                <td className={`${cell} text-muted`}>{formatNumber(l.games)}</td>
                <td className={clsx(cell, 'font-semibold', market.middle && l.growth > market.middle.growth && 'text-accent')}>{l.growth}% a week</td>
                <td className={cell}>{formatChange(l.downloads)}</td>
                <td className={cell}>{l.rating?.toFixed(1) ?? '–'}</td>
                <td className={cell}>{share(l.unhappy)}</td>
                <td className={cell}>{share(l.topShare)}</td>
                {withNew && <td className={cell}>{made ? `${formatRough(Math.max(0, made[0]))} – ${formatRough(made[1])}` : <span className="text-muted">Not known yet</span>}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function MarketView() {
  const { app, marketBy: by, actions } = useExplorer();
  const { market, failed, retry } = useMarket(by, app?.settings.country);
  const open = (unhappy: boolean) => (l: MarketLine) =>
    actions.showGames({ ...(by === 'genre' ? { genres: [l.id as Genre] } : { style: l.id }), hype: unhappy }, 'growing');
  const days = market?.since ? Math.round((Date.parse(market.asOf.slice(0, 10)) - Date.parse(market.since)) / DAY) + 1 : 0;
  return (
    <main className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6">
      <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
        <ChartNoAxesCombined aria-hidden className="size-6 text-accent" /> Market
      </h2>
      <p className="mt-1 mb-5 max-w-prose text-muted">Which kinds of games players want more of, how happy they are, and who gets the downloads.</p>
      <div role="group" aria-label="Compare" className="mb-5 flex gap-1.5">
        <Pill active={by === 'genre'} onClick={() => actions.setMarketBy('genre')}>Genres</Pill>
        <Pill active={by === 'style'} onClick={() => actions.setMarketBy('style')}>Game styles</Pill>
      </div>
      {market ? (
        market.lines.length === 0 ? (
          <Message icon={SearchX} title="No measured growth yet">
            This page compares games whose growth was measured in the past week. The free daily job does that: see “Free daily tracking” in the README, then get its results with git pull.
          </Message>
        ) : (
          <>
            <div className="mb-6 rounded-2xl border bg-surface p-4 text-sm">
              <p>
                Based on {formatNumber(market.measured)} games measured in the past week. Most of them are in a top chart, so this shows <strong className="font-semibold">what works among successful games</strong>, not the whole store.
              </p>
              {days < TRUSTED_DAYS && (
                <p className="mt-1.5 text-muted">
                  Measured since {formatDate(market.since)}, {days} {days === 1 ? 'day' : 'days'} so far. Holidays and single hits still weigh heavily: treat this as a first hint until about four weeks are in.
                </p>
              )}
            </div>
            <Openings lines={market.lines} all={market.voice} onOpen={open(true)} />
            <Table key={by} market={market} by={by} onOpen={open(false)} />
            <Voices market={market} by={by} />
          </>
        )
      ) : failed ? (
        <Message icon={RotateCcw} title="The market overview didn’t load">
          <p>Check that PlayQuest is still running.</p>
          <button type="button" className={`${secondaryButton} mt-4`} onClick={retry}>Try again</button>
        </Message>
      ) : (
        <div role="status" aria-label="Loading" className="space-y-2">
          {Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton h-12 rounded-xl" />)}
        </div>
      )}
    </main>
  );
}
