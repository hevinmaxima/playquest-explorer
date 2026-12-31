'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { axisTicks, dailyPoints, ratingRange, type DailyPoint } from '@/lib/chart';
import { formatCompact, formatDate, formatNumber } from '@/lib/format';
import type { HistoryPoint } from '@/lib/types';
import { InfoTip } from '../ui/InfoTip';
import { Pill } from '../ui/Pill';
import { card } from './shared';

const RANGES = [7, 30, 90, 365] as const;
const DAY = 86_400_000;
const LEFT = 48;
const RIGHT = 16;
const TOP = 10;
const BOTTOM = 24;

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

interface PlotProps {
  points: DailyPoint[];
  value: (p: DailyPoint) => number | null;
  domain: [number, number];
  ticks: number[];
  format: (n: number) => string;
  width: number;
  height: number;
  area?: boolean;
  active: number | null;
}

/** Where each day belongs between the first (0) and the last (1), as readings can be several days apart. */
function placesOf(points: DailyPoint[]) {
  const times = points.map((p) => Date.parse(p.date));
  const [from, to] = [times[0]!, times.at(-1)!];
  return times.map((t) => (to === from ? 0.5 : (t - from) / (to - from)));
}

/** One measure on one axis. Two of these share the days, because the two scales have nothing in common. */
function Plot({ points, value, domain: [low, high], ticks, format, width, height, area, active }: PlotProps) {
  const places = placesOf(points);
  const x = (i: number) => LEFT + places[i]! * (width - LEFT - RIGHT);
  const y = (v: number) => TOP + (1 - (v - low) / (high - low)) * (height - TOP - BOTTOM);
  const known = points.flatMap((p, i) => {
    const v = value(p);
    return v === null ? [] : [{ i, v }];
  });
  const line = known.map(({ i, v }, k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const base = height - BOTTOM;
  // Counted from the end, so the latest day is always labelled.
  const labelled = new Set<number>();
  let edge = Infinity;
  for (let i = points.length - 1; i >= 0; i--)
    if (edge - x(i) >= 80) {
      labelled.add(i);
      edge = x(i);
    }
  const end = known.at(-1);
  const marked = active === null ? end : known.find((k) => k.i === active);
  return (
    <svg width={width} height={height} aria-hidden className="block max-w-full text-muted">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} className="stroke-line" />
          <text x={LEFT - 8} y={y(t) + 4} textAnchor="end" className="fill-current text-[11px] tabular-nums">{format(t)}</text>
        </g>
      ))}
      {points.map((p, i) =>
        labelled.has(i) ? (
          <text key={p.date} x={x(i)} y={height - 6} textAnchor={i === points.length - 1 && points.length > 1 ? 'end' : 'middle'} className="fill-current text-[11px]">
            {shortDate(p.date)}
          </text>
        ) : null,
      )}
      {active !== null && <line x1={x(active)} x2={x(active)} y1={TOP} y2={base} className="stroke-control" />}
      {area && known.length > 1 && <path d={`${line}L${x(end!.i)},${base}L${x(known[0]!.i)},${base}Z`} className="fill-accent opacity-10" />}
      <path d={line} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" className="stroke-accent" />
      {marked && <circle cx={x(marked.i)} cy={y(marked.v)} r={5} strokeWidth={2} className="fill-accent stroke-surface" />}
    </svg>
  );
}

export function GrowthChart({ history, demo }: { history: HistoryPoint[]; demo: boolean }) {
  const [range, setRange] = useState<(typeof RANGES)[number]>(() => {
    const days = history.length ? (Date.parse(history.at(-1)!.date) - Date.parse(history[0]!.date)) / DAY : 0;
    return days > 8 ? 30 : 7;
  });
  const span = history.length ? (Date.parse(history.at(-1)!.date) - Date.parse(history[0]!.date)) / DAY : 0;
  // A longer range is only offered when it would show more.
  const ranges = RANGES.filter((r, i) => i < 2 || span > RANGES[i - 1]!);
  const [active, setActive] = useState<number | null>(null);
  const { ref, width } = useWidth();
  const points = dailyPoints(history, range);
  const last = points.length - 1;

  const ratings = points.flatMap((p) => p.rating ?? []);
  const gains = axisTicks(Math.max(0, ...points.map((p) => p.gained)));
  const [from, to] = ratings.length ? ratingRange(ratings) : [0, 1];
  const shown = active === null ? null : points[active];

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const share = (e.clientX - box.left - LEFT) / (box.width - LEFT - RIGHT);
    const off = placesOf(points).map((place) => Math.abs(place - share));
    setActive(off.indexOf(Math.min(...off)));
  };
  const move = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setActive((now) => Math.min(last, Math.max(0, (now ?? last) + step)));
  };
  const text = (p: DailyPoint) => `${formatDate(p.date)}: ${formatNumber(p.gained)} new downloads${p.rating === null ? '' : `, rated ${p.rating.toFixed(1)}`}`;

  return (
    <div className={card}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Time range" className="flex gap-1.5">
          {ranges.map((r) => (
            <Pill key={r} active={range === r} onClick={() => { setRange(r); setActive(null); }}>
              {r === 365 ? '1Y' : `${r}D`}
            </Pill>
          ))}
        </div>
        {demo && <span className="ml-auto rounded-md bg-raised px-2 py-1 text-xs font-medium">Simulated demo data</span>}
      </div>

      <div
        ref={ref}
        role="slider"
        tabIndex={0}
        aria-label="Daily downloads and rating. Use the left and right arrow keys to read each day."
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={active ?? last}
        aria-valuetext={points.length ? text(points[active ?? last]!) : undefined}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={move}
        className="relative touch-pan-y rounded-lg"
      >
        <h4 className="mb-1 flex items-center gap-1.5 text-[13px] font-medium text-muted">New downloads per day</h4>
        <Plot points={points} value={(p) => p.gained} domain={[0, gains.at(-1)!]} ticks={gains} format={formatCompact} width={width} height={190} area active={active} />
        {ratings.length > 0 && (
          <>
            <h4 className="mt-4 mb-1 text-[13px] font-medium text-muted">All-time star rating</h4>
            <Plot points={points} value={(p) => p.rating} domain={[from, to]} ticks={[from, to]} format={(n) => n.toFixed(1)} width={width} height={110} active={active} />
          </>
        )}
        {shown && (
          <div
            className="pointer-events-none absolute top-8 z-10 rounded-lg border bg-surface px-3 py-2 text-[13px] whitespace-nowrap shadow-md"
            style={active! > last / 2 ? { left: LEFT + 4 } : { right: RIGHT }}
          >
            <p className="text-muted">{formatDate(shown.date)}</p>
            <p><strong className="font-semibold tabular-nums">{formatNumber(shown.gained)}</strong> new downloads</p>
            {shown.rating !== null && <p><strong className="font-semibold tabular-nums">{shown.rating.toFixed(1)} ★</strong> all-time rating</p>}
          </div>
        )}
      </div>

      <details className="mt-4 text-sm">
        <summary className="w-fit cursor-pointer font-medium text-accent underline-offset-4 hover:underline">Show as a table</summary>
        <div className="thin-scroll mt-2 max-h-64 overflow-y-auto">
          <table className="w-full max-w-md text-left tabular-nums">
            <thead className="text-muted">
              <tr>
                <th scope="col" className="py-1.5 font-medium">Day</th>
                <th scope="col" className="py-1.5 text-right font-medium">New downloads</th>
                <th scope="col" className="py-1.5 text-right font-medium">Rating</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.date} className="border-t">
                  <td className="py-1.5">{formatDate(p.date)}</td>
                  <td className="py-1.5 text-right">{formatNumber(p.gained)}</td>
                  <td className="py-1.5 text-right">{p.rating?.toFixed(1) ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted">
        How is this measured? <InfoTip tip="dailyInstalls" label="daily downloads" />
      </p>
    </div>
  );
}
