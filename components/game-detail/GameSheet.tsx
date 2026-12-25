'use client';

import { ArrowLeft, Check, Link2, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useRef, useState } from 'react';
import { useExplorer } from '../explorer/ExplorerContext';
import { usePreviousGame } from '../explorer/useTrail';
import { iconButton } from '../ui/Message';
import { GameContent } from './GameContent';

function CopyLink({ compact }: { compact: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access was denied; the address bar still holds the same link.
    }
  };
  return (
    <button type="button" onClick={copy} className={`${iconButton} w-auto grid-flow-col gap-2 px-3 text-sm font-medium ${compact ? 'ml-auto' : ''}`}>
      {copied ? <Check aria-hidden className="size-4" /> : <Link2 aria-hidden className="size-4" />}
      <span aria-live="polite" className={compact ? 'max-sm:sr-only' : ''}>{copied ? 'Link copied' : 'Copy link'}</span>
    </button>
  );
}

/** Slide-over driven by the URL. The explorer stays mounted underneath. */
export function GameSheet() {
  const { openAppId, actions } = useExplorer();
  const previous = usePreviousGame();
  const panel = useRef<HTMLDivElement>(null);
  // Keeps the last game visible while the sheet slides out.
  const [shownId, setShownId] = useState(openAppId);
  if (openAppId && openAppId !== shownId) setShownId(openAppId);

  return (
    <Dialog.Root open={openAppId !== null} onOpenChange={(open) => !open && actions.closeGame()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          ref={panel}
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            // Focus the panel itself, so the first control does not look pre-selected.
            e.preventDefault();
            panel.current?.focus();
          }}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-4xl flex-col bg-bg shadow-2xl outline-none data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in"
        >
          <div className="flex items-center border-b bg-surface px-2 py-1.5 sm:px-4">
            {previous && (
              <button
                type="button"
                onClick={actions.previousGame}
                className="mr-2 inline-flex h-10 min-w-0 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-accent transition-colors hover:bg-raised"
              >
                <ArrowLeft aria-hidden className="size-4 shrink-0" />
                <span className="truncate">Back to {previous.title}</span>
              </button>
            )}
            <CopyLink compact={previous !== null} />
            <Dialog.Close aria-label="Close details" className={`${iconButton} ${previous ? '' : 'ml-auto'}`}>
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          {shownId && <GameContent key={shownId} appId={shownId} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
