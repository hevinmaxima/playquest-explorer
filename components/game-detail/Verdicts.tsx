'use client';

import clsx from 'clsx';
import { useState } from 'react';
import type { DeepBehavior, Game, GameDetail } from '@/lib/types';
import { verdictsFor } from '@/lib/verdicts';
import { InfoTip, Tip } from '../ui/InfoTip';

const TONES = {
  good: 'bg-accent-soft text-accent',
  bad: 'bg-sale-soft text-sale',
  neutral: 'bg-raised text-ink',
};
const SIGNS = { good: '✓', bad: '!', neutral: '•' };

export function Verdicts({ game, detail, behavior }: { game: Game; detail: GameDetail | null; behavior: DeepBehavior | null }) {
  const [today] = useState(() => new Date().toISOString());
  const verdicts = verdictsFor(game, detail, behavior, today);
  if (verdicts.length === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-1.5">
      <ul aria-label="Quick verdict" className="contents">
        {verdicts.map((v) => (
          <li key={v.id}>
            <Tip content={v.reason} className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', TONES[v.tone])}>
              <span aria-hidden>{SIGNS[v.tone]}</span>
              {v.label}
            </Tip>
          </li>
        ))}
      </ul>
      <InfoTip tip="verdicts" label="these verdicts" />
    </div>
  );
}
