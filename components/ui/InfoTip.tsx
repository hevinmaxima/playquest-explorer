'use client';

import { Info } from 'lucide-react';
import { Tooltip } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { TIPS, type TipKey } from '@/lib/tooltips';

/** Explanation that opens on hover, keyboard focus and tap. */
export function Tip({
  content,
  label,
  className,
  children,
}: {
  content: ReactNode;
  /** Read out instead of the children, when those do not speak for themselves. */
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip.Root open={open} onOpenChange={setOpen}>
      <Tooltip.Trigger
        type="button"
        aria-label={label}
        // Radix closes on press by default, which would make taps useless on touch screens.
        onPointerDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.preventDefault();
          setOpen(true);
        }}
        className={className}
      >
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          collisionPadding={12}
          className="z-[70] max-w-72 animate-fade-in rounded-lg bg-ink px-3 py-2 text-[13px] leading-snug text-bg shadow-lg"
        >
          {content}
          <Tooltip.Arrow className="fill-ink" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** The ⓘ next to a label. */
export function InfoTip({ tip, label }: { tip: TipKey; label: string }) {
  return (
    <Tip
      content={TIPS[tip]}
      label={`About ${label}`}
      className="relative inline-flex shrink-0 rounded-full text-muted transition-colors before:absolute before:-inset-2 hover:text-accent"
    >
      <Info aria-hidden className="size-3.5" />
    </Tip>
  );
}
