import type { HistoryPoint } from './types.ts';

export interface DailyPoint {
  date: string;
  /** New downloads that day. After a gap in the snapshots, the average of the days in between. */
  gained: number;
  rating: number | null;
}

const DAY = 86_400_000;

/** Turns running totals into downloads per day, for the latest `days` days. */
export function dailyPoints(history: readonly HistoryPoint[], days: number): DailyPoint[] {
  const points = history.slice(1).map((p, i) => {
    const before = history[i]!;
    const gap = Math.max(1, Math.round((Date.parse(p.date) - Date.parse(before.date)) / DAY));
    return { date: p.date, gained: Math.max(0, Math.round((p.installs - before.installs) / gap)), rating: p.rating };
  });
  const last = points.at(-1);
  return last ? points.filter((p) => Date.parse(last.date) - Date.parse(p.date) < days * DAY) : [];
}

/** Round axis values from zero to just above the highest value. */
export function axisTicks(highest: number, count = 3): number[] {
  if (highest <= 0) return [0, 1];
  const rough = highest / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough)!);
  const ticks = [0];
  while (ticks.at(-1)! < highest) ticks.push(ticks.length * step);
  return ticks;
}

/** Star ratings barely move, so the axis zooms in, but never so far that 0.1 looks dramatic. */
export function ratingRange(ratings: number[]): [number, number] {
  const [low, high] = [Math.min(...ratings), Math.max(...ratings)];
  let from = Math.floor((low - 0.2) * 2) / 2;
  let to = Math.ceil((high + 0.2) * 2) / 2;
  from = Math.max(1, from);
  to = Math.min(5, to);
  if (to - from < 1) from = Math.max(1, to - 1);
  return [from, Math.max(to, from + 1)];
}
