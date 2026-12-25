import { Star } from 'lucide-react';
import { formatNumber, formatRating } from '@/lib/format';
import type { GameDetail } from '@/lib/types';
import { Section } from './Section';

const STARS = [5, 4, 3, 2, 1] as const;

export function RatingBreakdown({ game }: { game: GameDetail }) {
  const h = game.histogram;
  if (!h) return null;
  const total = STARS.reduce((sum, s) => sum + h[s], 0);
  return (
    <Section title="Rating breakdown" tip="histogram">
      <div className="flex flex-col gap-5 rounded-2xl border bg-surface p-5 sm:flex-row sm:items-center sm:gap-8">
        <div className="shrink-0 sm:text-center">
          <p className="font-display text-5xl font-bold tabular-nums">{formatRating(game.rating)}</p>
          <p className="mt-1 text-[13px] text-muted tabular-nums">{formatNumber(total)} ratings</p>
        </div>
        <table className="flex-1 border-separate border-spacing-y-1 text-sm tabular-nums">
          <caption className="sr-only">Share of ratings by number of stars</caption>
          <tbody>
            {STARS.map((s) => {
              const share = (h[s] / total) * 100;
              return (
                <tr key={s} title={`${formatNumber(h[s])} people gave ${s} ${s === 1 ? 'star' : 'stars'}`} className="group">
                  <th scope="row" className="w-10 font-medium">
                    <span className="inline-flex items-center gap-1">
                      {s}
                      <Star aria-label="stars" className="size-3.5 fill-star text-star" />
                    </span>
                  </th>
                  <td aria-hidden className="w-full px-3">
                    <div className="h-3 rounded-r bg-raised">
                      <div className="h-full rounded-r bg-accent transition-opacity group-hover:opacity-80" style={{ width: `${share}%` }} />
                    </div>
                  </td>
                  <td className="text-right font-medium">{share.toFixed(1)}%</td>
                  <td className="hidden pl-4 text-right text-muted sm:table-cell">{formatNumber(h[s])}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
