'use client';

import { Play, Zap } from 'lucide-react';
import { useState } from 'react';
import { formatDate, formatNumber } from '@/lib/format';
import { LIST_GB, type AppStatus } from '@/lib/settings';
import { useExplorer } from '../explorer/ExplorerContext';
import { InfoTip } from '../ui/InfoTip';
import { primaryButton, secondaryButton } from '../ui/Message';

const plural = (n: number, word: string) => `${formatNumber(n)} ${word}${n === 1 ? '' : 's'}`;
const percent = (part: number, whole: number) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : '0%');

function describe({ list, settings }: AppStatus): string {
  if (!list) return '';
  const { completed, read, of, nextAt, found, restarts, free } = list;
  const left = LIST_GB * (1 - (of ? read / of : 0));
  const days = settings.dailyGb && !free ? Math.max(1, Math.ceil(left / settings.dailyGb)) : null;
  const again = restarts > 0 ? ' Google replaced its list before it was finished, so it started over. Reading it without the limit avoids that.' : '';
  if (completed === 0)
    return `PlayQuest first has to remember every app on Google’s list (${percent(read, of)} done). A week after that it compares the list again, and whatever was added is new. Until then, this page shows new games found through charts, links and samples. The list is about ${LIST_GB} GB${days ? `, which takes about ${plural(days, 'day')} within your daily limit` : ''}.${again}`;
  if (nextAt === null) return `Looking for apps that were added to Google’s list (${percent(read, of)} done). ${plural(found, 'new app')} found so far.${again}`;
  return `${plural(found, 'new app')} found on Google’s list so far. The next comparison starts on ${formatDate(new Date(nextAt).toISOString())}.`;
}

/** How far the search for brand-new apps is, and what the owner can do about it. */
export function ListNotice() {
  const { app, changeSettings } = useExplorer();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!app) return null;
  if (!app.editable || !app.list)
    return (
      <p className="mb-5 rounded-2xl border bg-surface p-4 text-sm text-muted">
        This page only knows the games of the present catalog, which come from the top charts. The local library (DATA_MODE=mock) also finds
        games that are in no chart yet.
      </p>
    );

  const { settings, list } = app;
  const listing = list.completed === 0 || list.nextAt === null;
  const change = async (next: Parameters<typeof changeSettings>[0]) => {
    setBusy(true);
    setFailed(false);
    await changeSettings(next).catch(() => setFailed(true));
    setBusy(false);
  };
  return (
    <section aria-label="Finding new apps" className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border bg-surface p-4">
      <p className="min-w-0 flex-1 basis-72 text-[13px] text-muted">
        {!settings.collecting && <strong className="font-semibold text-ink">Collecting is paused, so nothing new is being found. </strong>}
        {describe(app)} <InfoTip tip="newApps" label="finding new apps" />
        {failed && <span className="block font-medium text-sale">That didn’t work. Check that PlayQuest is still running.</span>}
      </p>
      {!settings.collecting ? (
        <button type="button" disabled={busy} className={primaryButton} onClick={() => change({ collecting: true })}>
          <Play aria-hidden className="size-4" />
          Start collecting
        </button>
      ) : listing && settings.dailyGb > 0 ? (
        <button type="button" disabled={busy} className={secondaryButton} onClick={() => change({ freeList: !list.free })}>
          <Zap aria-hidden className="size-4" />
          {list.free ? 'Back to the daily limit' : `Read the list now (${LIST_GB} GB)`}
        </button>
      ) : null}
    </section>
  );
}
