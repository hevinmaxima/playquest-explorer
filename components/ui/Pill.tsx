import clsx from 'clsx';
import type { ComponentProps } from 'react';

/** Toggle button used for quick picks and tiers. */
export function Pill({ active, className, ...props }: ComponentProps<'button'> & { active: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={clsx(
        'rounded-full border px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors',
        active
          ? 'border-accent bg-accent text-accent-ink'
          : 'border-line bg-surface text-ink hover:border-control hover:bg-raised',
        className,
      )}
      {...props}
    />
  );
}
