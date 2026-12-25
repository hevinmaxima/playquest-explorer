'use client';

import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { formatNumber } from '@/lib/format';
import { activeChips } from '@/lib/filters';
import { useExplorer } from '../explorer/ExplorerContext';
import { iconButton, primaryButton, secondaryButton } from '../ui/Message';
import { FilterPanel } from './FilterPanel';

/** Filters for phones and tablets, where there is no room for the sidebar. */
export function FilterDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { filters, summary, actions } = useExplorer();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 flex w-[min(22rem,92vw)] flex-col overflow-hidden bg-surface shadow-2xl data-[state=closed]:animate-drawer-out data-[state=open]:animate-drawer-in"
        >
          <div className="flex items-center justify-between border-b py-2 pr-2 pl-5">
            <Dialog.Title className="font-display text-lg font-semibold">Filters</Dialog.Title>
            <Dialog.Close aria-label="Close filters" className={iconButton}>
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          <div className="thin-scroll relative flex-1 overflow-y-auto overscroll-contain px-5">
            <FilterPanel />
          </div>
          <div className="flex gap-2 border-t p-3">
            <button
              type="button"
              className={secondaryButton}
              disabled={activeChips(filters).length === 0}
              onClick={actions.resetFilters}
            >
              Reset
            </button>
            <Dialog.Close className={`${primaryButton} flex-1`}>
              {summary ? `Show ${formatNumber(summary.total)} ${summary.total === 1 ? 'game' : 'games'}` : 'Show games'}
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
