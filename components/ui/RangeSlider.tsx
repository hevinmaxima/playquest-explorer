'use client';

import { Slider } from 'radix-ui';
import { useState } from 'react';

interface Props {
  value: number[];
  min: number;
  max: number;
  step: number;
  /** One accessible name per handle. */
  labels: string[];
  format: (value: number, index: number) => string;
  onCommit: (value: number[]) => void;
}

/** Slider with one or two handles. Follows the pointer locally and commits when released. */
export function RangeSlider({ value, min, max, step, labels, format, onCommit }: Props) {
  const [draft, setDraft] = useState<number[] | null>(null);
  const shown = draft ?? value;
  return (
    <div>
      <div className="mb-2 flex justify-between text-[13px] font-medium tabular-nums">
        {shown.map((v, i) => (
          <span key={i}>{format(v, i)}</span>
        ))}
      </div>
      <Slider.Root
        className="relative flex h-6 w-full touch-none items-center select-none"
        value={shown}
        min={min}
        max={max}
        step={step}
        onValueChange={setDraft}
        onValueCommit={(next) => {
          setDraft(null);
          onCommit(next);
        }}
      >
        <Slider.Track className="relative h-1.5 grow rounded-full bg-raised">
          <Slider.Range className="absolute h-full rounded-full bg-accent" />
        </Slider.Track>
        {shown.map((v, i) => (
          <Slider.Thumb
            key={i}
            aria-label={labels[i]}
            aria-valuetext={format(v, i)}
            className="block size-5 cursor-grab rounded-full border-2 border-accent bg-surface shadow-sm transition-shadow hover:shadow-md active:cursor-grabbing"
          />
        ))}
      </Slider.Root>
    </div>
  );
}
