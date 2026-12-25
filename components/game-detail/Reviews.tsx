'use client';

import { Star, ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { formatDate, formatNumber } from '@/lib/format';
import type { Review } from '@/lib/types';
import { Pill } from '../ui/Pill';
import { Section } from './Section';

const FILTERS = [
  { id: 'all', label: 'All', scores: [1, 2, 3, 4, 5] },
  { id: '5', label: '5★', scores: [5] },
  { id: '4', label: '4★', scores: [4] },
  { id: 'low', label: '1–2★', scores: [1, 2] },
];

export function Reviews({ reviews }: { reviews: Review[] }) {
  const [filter, setFilter] = useState(FILTERS[0]!);
  if (reviews.length === 0) return null;
  const shown = reviews.filter((r) => filter.scores.includes(r.score));
  return (
    <Section title="User reviews" tip="reviews">
      <div role="group" aria-label="Filter reviews by stars" className="mb-4 flex gap-1.5">
        {FILTERS.map((f) => (
          <Pill key={f.id} active={f === filter} onClick={() => setFilter(f)}>
            {f.label}
          </Pill>
        ))}
      </div>
      {shown.length === 0 && <p className="text-muted">No {filter.label} reviews in this sample.</p>}
      <ul className="space-y-3">
        {shown.map((r) => (
          <li key={r.id} className="rounded-2xl border bg-surface p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="font-semibold">{r.author}</span>
              <span role="img" aria-label={`${r.score} out of 5 stars`} className="inline-flex gap-0.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} aria-hidden className={s <= r.score ? 'size-3.5 fill-star text-star' : 'size-3.5 text-control'} />
                ))}
              </span>
              <span className="text-muted">{formatDate(r.date)}</span>
            </div>
            <p className="mt-2 max-w-prose text-[15px] leading-relaxed break-words">{r.text}</p>
            {r.helpful > 0 && (
              <p className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-muted">
                <ThumbsUp aria-hidden className="size-3.5" />
                {formatNumber(r.helpful)} found this helpful
              </p>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
