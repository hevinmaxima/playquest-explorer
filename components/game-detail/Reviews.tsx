'use client';

import { CornerDownRight, Star, ThumbsUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { signalsIn, TOPICS } from '@/lib/behavior';
import { formatDate, formatNumber } from '@/lib/format';
import type { Review } from '@/lib/types';
import { secondaryButton } from '../ui/Message';
import { Pill } from '../ui/Pill';
import { Section } from './Section';

const FILTERS = [
  { id: 'all', label: 'All', scores: [1, 2, 3, 4, 5] },
  { id: '5', label: '5★', scores: [5] },
  { id: '4', label: '4★', scores: [4] },
  { id: 'low', label: '1–2★', scores: [1, 2] },
];
const AT_FIRST = 10;

function ReviewCard({ review: r }: { review: Review }) {
  return (
    <li className="rounded-2xl border bg-surface p-4">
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
      {r.reply && (
        <div className="mt-3 flex gap-2.5 rounded-xl bg-raised p-3 text-sm">
          <CornerDownRight aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
          <div className="min-w-0">
            <p className="font-semibold">
              Reply from the studio
              {r.reply.date && <span className="ml-2 font-normal text-muted">{formatDate(r.reply.date)}</span>}
            </p>
            <p className="mt-1 max-w-prose leading-relaxed break-words whitespace-pre-line">{r.reply.text}</p>
          </div>
        </div>
      )}
    </li>
  );
}

export function Reviews({ reviews }: { reviews: Review[] }) {
  const [filter, setFilter] = useState(FILTERS[0]!);
  const [topic, setTopic] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  // Ratings without words count in the statistics, but there is nothing to read.
  const written = useMemo(
    () => reviews.filter((r) => r.text).map((r) => ({ ...r, signals: r.signals ?? signalsIn(r.text, r.score) })),
    [reviews],
  );
  if (written.length === 0) return null;
  const about = (id: string) => {
    const { signals } = TOPICS.find((t) => t.id === id)!;
    return written.filter((r) => r.signals.some((s) => signals.includes(s)));
  };
  const matching = (topic ? about(topic) : written).filter((r) => filter.scores.includes(r.score));
  const shown = all ? matching : matching.slice(0, AT_FIRST);
  return (
    <Section title="User reviews" tip="reviews">
      <div className="mb-4 flex flex-wrap gap-x-5 gap-y-2">
        <div role="group" aria-label="Filter reviews by stars" className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Pill key={f.id} active={f === filter} onClick={() => setFilter(f)}>
              {f.label}
            </Pill>
          ))}
        </div>
        <div role="group" aria-label="Filter reviews by topic" className="flex flex-wrap gap-1.5">
          {TOPICS.map((t) => (
            <Pill key={t.id} active={topic === t.id} onClick={() => setTopic(topic === t.id ? null : t.id)}>
              {t.label} <span className="tabular-nums opacity-80">{about(t.id).length}</span>
            </Pill>
          ))}
        </div>
      </div>
      {matching.length === 0 && <p className="text-muted">No reviews in this sample match both choices.</p>}
      <ul className="space-y-3">
        {shown.map((r) => (
          <ReviewCard key={r.id} review={r} />
        ))}
      </ul>
      {matching.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className={`${secondaryButton} mt-4`}>
          Show all {matching.length} reviews
        </button>
      )}
    </Section>
  );
}
