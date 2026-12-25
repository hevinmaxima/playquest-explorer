import type { ReactNode } from 'react';
import type { TipKey } from '@/lib/tooltips';
import { InfoTip } from '../ui/InfoTip';

export function Section({ title, tip, children }: { title: string; tip?: TipKey; children: ReactNode }) {
  return (
    <section aria-label={title} className="pt-9">
      <div className="mb-3 flex items-center gap-2">
        <h3 className="font-display text-lg font-semibold">{title}</h3>
        {tip && <InfoTip tip={tip} label={title} />}
      </div>
      {children}
    </section>
  );
}
