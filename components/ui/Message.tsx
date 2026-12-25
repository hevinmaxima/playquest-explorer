import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Centred notice for empty and error states. */
export function Message({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center">
      <Icon aria-hidden className="mb-4 size-10 text-muted" strokeWidth={1.5} />
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      <div className="mt-2 w-full text-muted">{children}</div>
    </div>
  );
}

export const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90';
export const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-medium transition-colors hover:border-control hover:bg-raised';
export const iconButton =
  'inline-grid size-10 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-raised hover:text-ink';
