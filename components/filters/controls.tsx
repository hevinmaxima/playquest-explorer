'use client';

import clsx from 'clsx';
import { Check, ChevronDown } from 'lucide-react';
import { Checkbox, Collapsible, RadioGroup, Switch } from 'radix-ui';
import { useId, type ReactNode } from 'react';
import { formatNumber } from '@/lib/format';
import type { TipKey } from '@/lib/tooltips';
import { InfoTip } from '../ui/InfoTip';

export function FilterSection({ title, tip, children }: { title: string; tip: TipKey; children: ReactNode }) {
  return (
    <Collapsible.Root defaultOpen className="border-b py-4 last:border-b-0">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <InfoTip tip={tip} label={title} />
        <Collapsible.Trigger
          aria-label={`Show or hide ${title}`}
          className="group -my-1 ml-auto rounded-md p-1.5 text-muted hover:bg-raised hover:text-ink"
        >
          <ChevronDown aria-hidden className="size-4 transition-transform group-data-[state=open]:rotate-180" />
        </Collapsible.Trigger>
      </div>
      <Collapsible.Content className="pt-3">{children}</Collapsible.Content>
    </Collapsible.Root>
  );
}

export function SubLabel({ children, tip, label }: { children: ReactNode; tip: TipKey; label: string }) {
  return (
    <div className="mb-2 flex items-center gap-2 text-[13px] font-medium text-muted">
      {children}
      <InfoTip tip={tip} label={label} />
    </div>
  );
}

export function CheckRow({
  checked,
  onChange,
  children,
  count,
}: {
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
  count?: number;
}) {
  return (
    <label
      className={clsx(
        'flex cursor-pointer items-center gap-2.5 rounded-md px-1.5 py-1.5 text-sm hover:bg-raised',
        count === 0 && !checked && 'text-muted',
      )}
    >
      <Checkbox.Root
        checked={checked}
        onCheckedChange={onChange}
        className="grid size-[18px] shrink-0 place-items-center rounded border border-control bg-surface data-[state=checked]:border-accent data-[state=checked]:bg-accent"
      >
        <Checkbox.Indicator>
          <Check aria-hidden className="size-3.5 text-accent-ink" strokeWidth={3} />
        </Checkbox.Indicator>
      </Checkbox.Root>
      <span className="flex-1">{children}</span>
      {count !== undefined && <span className="text-xs text-muted tabular-nums">{formatNumber(count)}</span>}
    </label>
  );
}

export function SwitchRow({
  checked,
  onChange,
  label,
  tip,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  tip: TipKey;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2 py-1.5 text-sm">
      <label htmlFor={id} className="cursor-pointer">
        {label}
      </label>
      <InfoTip tip={tip} label={label} />
      <Switch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        className="ml-auto h-[22px] w-10 shrink-0 rounded-full bg-control p-0.5 transition-colors data-[state=checked]:bg-accent"
      >
        <Switch.Thumb className="block size-[18px] rounded-full bg-surface shadow-sm transition-transform data-[state=checked]:translate-x-[18px]" />
      </Switch.Root>
    </div>
  );
}

export function ChoicePills<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={(v) => onChange(v as T)}
      className="flex flex-wrap gap-1.5"
    >
      {options.map((o) => (
        <RadioGroup.Item
          key={o.id}
          value={o.id}
          className="rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] font-medium transition-colors hover:border-control hover:bg-raised data-[state=checked]:border-accent data-[state=checked]:bg-accent data-[state=checked]:text-accent-ink"
        >
          {o.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
