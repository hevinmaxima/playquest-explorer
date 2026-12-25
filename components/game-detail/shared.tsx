'use client';

import { CircleAlert, FlaskConical } from 'lucide-react';
import type { ReactNode } from 'react';
import type { TipKey } from '@/lib/tooltips';
import { InfoTip } from '../ui/InfoTip';
import { secondaryButton } from '../ui/Message';

/** One row of a list of facts. */
export function Fact({ label, tip, children }: { label: string; tip?: TipKey; children: ReactNode }) {
  return (
    <div className="border-b py-3 last:border-b-0 sm:grid sm:grid-cols-[13rem_1fr] sm:gap-4">
      <dt className="flex items-center gap-1.5 text-muted">
        {label}
        {tip && <InfoTip tip={tip} label={label} />}
      </dt>
      <dd className="max-w-prose font-medium max-sm:mt-0.5">{children}</dd>
    </div>
  );
}

export const card = 'rounded-2xl border bg-surface p-5';

export function Skeleton({ label, heights }: { label: string; heights: string[] }) {
  return (
    <div role="status" aria-label={label} className="space-y-4 pt-9">
      {heights.map((h, i) => (
        <div key={i} className={`skeleton ${h}`} />
      ))}
    </div>
  );
}

export function DemoNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2 rounded-xl border bg-surface px-4 py-3 text-sm">
      <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0 text-muted" />
      <span>
        <strong className="font-semibold">Demo figures.</strong> {children}
      </span>
    </p>
  );
}

export function Unavailable({ children, onRetry }: { children: ReactNode; onRetry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-surface px-4 py-3 text-sm">
      <CircleAlert aria-hidden className="size-4 shrink-0 text-muted" />
      <span className="min-w-0 flex-1">{children}</span>
      <button type="button" onClick={onRetry} className={secondaryButton}>
        Try again
      </button>
    </div>
  );
}
