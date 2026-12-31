'use client';

import { DatabaseZap, Pause, Play } from 'lucide-react';
import { useState } from 'react';
import { formatNumber, formatRough } from '@/lib/format';
import type { CollectorStatus } from '@/lib/library/collector';
import { GB, type Settings } from '@/lib/settings';
import { useExplorer } from '../explorer/ExplorerContext';
import { InfoTip } from '../ui/InfoTip';
import { primaryButton, secondaryButton } from '../ui/Message';

function phaseText(c: CollectorStatus): string {
  switch (c.phase) {
    case 'starting':
      return 'Getting ready…';
    case 'watching':
      return 'Reading new games again to see which ones take off.';
    case 'listing':
      return 'Going through Google’s full list to spot apps that were added.';
    case 'fresh':
      return 'Opening apps that are new on Google’s list.';
    case 'resting':
      return 'Today’s download limit is used up. Collecting carries on after midnight.';
    case 'sampling':
      return 'Reading a random sample to work out how many games exist.';
    case 'following':
      return 'Checking listed games and following the links on their pages.';
    case 'searching':
      return `Going through Google’s full list, likely games first (${((c.files / Math.max(1, c.filesTotal)) * 100).toFixed(1)}% opened).`;
    case 'waiting':
      return `Taking a break because Google asked for one or the connection dropped. Trying again at ${new Date(
        c.retryAt ?? Date.now(),
      ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
    case 'done':
      return 'Every page on the list has been read.';
  }
}

const size = (bytes: number) => (bytes < GB ? `${Math.round(bytes / 1e6)} MB` : `${(bytes / GB).toFixed(1)} GB`);
const usedToday = (bytes: number, { dailyGb }: Settings) => `${size(bytes)}${dailyGb ? ` of ${dailyGb} GB` : ''} used today`;

/** Shows how much of the store the library covers, and starts or pauses collecting. */
export function CollectorBar() {
  const { app, changeSettings } = useExplorer();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!app?.editable) return null;

  const { collector, librarySize, listedSize, listImport, storeSize, settings } = app;
  const checked = librarySize - listedSize;
  const running = !!collector?.running;
  const share = Math.min(checked / storeSize, 1);
  const listedShare = Math.min(librarySize / storeSize, 1);

  const setCollecting = async (collecting: boolean) => {
    setFailed(false);
    setBusy(true);
    await changeSettings({ collecting }).catch(() => setFailed(true));
    setBusy(false);
  };

  return (
    <section aria-label="Library" className="mb-5 rounded-2xl border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <DatabaseZap aria-hidden className="size-6 shrink-0 text-accent max-sm:hidden" />
        <div className="min-w-0 flex-1 basis-64">
          <p className="flex flex-wrap items-center gap-x-1.5">
            <span>
              Your library has <strong className="font-semibold tabular-nums">{formatNumber(librarySize)}</strong> games. Google Play has
              about {formatRough(storeSize)}.
            </span>
            <InfoTip tip="collector" label="collecting games" />
          </p>
          <div
            role="progressbar"
            aria-label="Share of all games checked"
            aria-valuenow={Math.round(share * 100)}
            className="relative my-2 h-1.5 overflow-hidden rounded-full bg-raised"
          >
            <div className="absolute inset-y-0 left-0 rounded-full bg-accent/35 transition-[width]" style={{ width: `${listedShare * 100}%` }} />
            <div className="absolute inset-y-0 left-0 rounded-full bg-accent transition-[width]" style={{ width: `${share * 100}%` }} />
          </div>
          {listedSize > 0 && (
            <p className="mb-1 text-[13px]">
              <strong className="font-semibold tabular-nums">{formatNumber(checked)}</strong> are checked on Google Play.{' '}
              <span className="tabular-nums">{formatNumber(listedSize)}</span> come from a published list, with basic facts only.
            </p>
          )}
          <p className="text-[13px] text-muted">
            {listImport?.running ? (
              <span className="tabular-nums">
                Adding games from {listImport.name || 'a list'}: {formatNumber(listImport.games)} games found in{' '}
                {formatNumber(listImport.rows)} apps.
              </span>
            ) : running ? (
              <>
                {phaseText(collector)}{' '}
                <span className="tabular-nums">
                  Since it started: {formatNumber(collector.pages)} pages read ({formatNumber(collector.perMinute)} a minute), {formatNumber(collector.added)} new games found.{' '}
                  {usedToday(app.usedToday, settings)}.
                </span>
              </>
            ) : settings.collecting && collector?.phase === 'done' ? (
              'Every page on the list has been read. PlayQuest checks for new games every few hours while it is open.'
            ) : (
              `Collecting finds new games, follows the ones that take off, and fills your library, popular games first. It downloads ${
                settings.dailyGb ? `up to ${settings.dailyGb} GB a day` : 'as much as it can'
              }, which you can change in the settings. Reading every last page would be about 750 GB. Pause at any time; it carries on where it stopped.`
            )}
          </p>
          {(failed || app.collectorFailed) && (
            <p className="mt-1 text-[13px] font-medium text-sale">
              {failed ? 'That didn’t work. Check that PlayQuest is still running.' : 'Collecting stopped because of a problem. Nothing was lost; start it again to continue.'}
            </p>
          )}
        </div>
        {settings.collecting && !app.collectorFailed ? (
          <button type="button" disabled={busy} className={secondaryButton} onClick={() => setCollecting(false)}>
            <Pause aria-hidden className="size-4" />
            Pause
          </button>
        ) : (
          <button type="button" disabled={busy} className={primaryButton} onClick={() => setCollecting(true)}>
            <Play aria-hidden className="size-4" />
            {collector ? 'Continue collecting' : 'Collect all games'}
          </button>
        )}
      </div>
    </section>
  );
}
