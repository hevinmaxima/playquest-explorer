'use client';

import { Info } from 'lucide-react';
import { Tooltip } from 'radix-ui';
import { useState } from 'react';
import { TIPS, type TipKey } from '@/lib/tooltips';

/** The ⓘ next to a label. Opens on hover, keyboard focus and tap. */
export function InfoTip({ tip, label }: { tip: TipKey; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip.Root open={open} onOpenChange={setOpen}>
      <Tooltip.Trigger
        type="button"
        aria-label={`About ${label}`}
        // Radix closes on press by default, which would make taps useless on touch screens.
        onPointerDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.preventDefault();
          setOpen(true);
        }}
        className="relative inline-flex shrink-0 rounded-full text-muted transition-colors before:absolute before:-inset-2 hover:text-accent"
      >
        <Info aria-hidden className="size-3.5" />
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          sideOffset={6}
          collisionPadding={12}
          className="z-[70] max-w-72 animate-fade-in rounded-lg bg-ink px-3 py-2 text-[13px] leading-snug text-bg shadow-lg"
        >
          {TIPS[tip]}
          <Tooltip.Arrow className="fill-ink" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
