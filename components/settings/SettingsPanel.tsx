'use client';

import clsx from 'clsx';
import { FileUp, Power, Settings as SettingsIcon, X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useId, useRef, useState, type ReactNode } from 'react';
import { formatNumber } from '@/lib/format';
import { playStoreService } from '@/lib/playStoreService';
import { COUNTRIES, DAILY_LIMITS, SPEEDS, type AppStatus, type Settings } from '@/lib/settings';
import { useExplorer } from '../explorer/ExplorerContext';
import { ChoicePills } from '../filters/controls';
import { iconButton, secondaryButton } from '../ui/Message';

function Row({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="border-t py-5">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-0.5 text-sm text-muted">{hint}</p>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** Adds a published list of apps, which is far quicker than discovering them page by page. */
function ImportRow({ app }: { app: AppStatus }) {
  const { importList } = useExplorer();
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const last = app.listImport;
  const busy = sending || !!last?.running;

  const send = async (file: File) => {
    setProblem(null);
    setSending(true);
    await importList(file).catch((error: Error) => setProblem(error.message));
    setSending(false);
    if (input.current) input.current.value = '';
  };

  return (
    <Row title="Import a newer list" hint="Adds hundreds of thousands of games within minutes. The built-in list is from November 2025.">
      <ol className="mb-3 list-decimal space-y-1 pl-5 text-sm">
        <li>
          Open{' '}
          <a href="https://appgoblin.info/free-app-datasets" target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline underline-offset-2">
            AppGoblin’s free datasets
          </a>{' '}
          and create a free account.
        </li>
        <li>Download the newest “App Metrics” file. Its name ends in .tsv.xz, and there is no need to unpack it.</li>
        <li>Choose that file here.</li>
      </ol>
      <input
        ref={input}
        type="file"
        accept=".tsv,.csv,.txt,.gz,.xz"
        className="sr-only"
        aria-label="List of apps"
        tabIndex={-1}
        onChange={(e) => e.target.files?.[0] && void send(e.target.files[0])}
      />
      <button type="button" disabled={busy} className={`${secondaryButton} disabled:cursor-not-allowed disabled:opacity-60`} onClick={() => input.current?.click()}>
        <FileUp aria-hidden className="size-4" />
        {sending ? 'Sending…' : 'Choose file'}
      </button>
      <p aria-live="polite" className={clsx('mt-2 text-sm', problem || last?.problem ? 'font-medium text-sale' : 'text-muted')}>
        {problem ??
          last?.problem ??
          (last && last.games > 0
            ? `${last.running ? 'Importing' : 'Imported'} ${last.name}: ${formatNumber(last.games)} games in ${formatNumber(last.rows)} apps.`
            : null)}
      </p>
    </Row>
  );
}

function Panel({ app, onStopped }: { app: AppStatus; onStopped: () => void }) {
  const { changeSettings } = useExplorer();
  const [failed, setFailed] = useState(false);
  const countryId = useId();
  const { settings } = app;

  const attempt = (work: Promise<unknown>) => {
    setFailed(false);
    work.catch(() => setFailed(true));
  };
  const change = (next: Partial<Settings>) => attempt(changeSettings(next));

  return (
    <>
      <p aria-live="polite" className={clsx('text-sm font-medium text-sale', failed && 'pb-4')}>
        {failed && 'That didn’t work. Check that PlayQuest is still running, then try again.'}
      </p>
      <Row
        title="Country"
        hint="Sets the store that prices, sales and availability come from. Every country has its own library, so a new one starts empty and has to be collected."
      >
        <label htmlFor={countryId} className="sr-only">Country</label>
        <select
          id={countryId}
          value={settings.country}
          onChange={(e) => change({ country: e.target.value })}
          className="h-10 w-full rounded-lg border border-control bg-surface px-3 text-sm"
        >
          {!COUNTRIES.some((c) => c.id === settings.country) && (
            <option value={settings.country}>{settings.country.toUpperCase()}</option>
          )}
          {COUNTRIES.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
      </Row>
      <ImportRow app={app} />
      <Row
        title="Collecting speed"
        hint="Faster uses more of your internet connection, and Google is more likely to ask for a break."
      >
        <ChoicePills label="Collecting speed" value={settings.speed} options={SPEEDS} onChange={(speed) => change({ speed })} />
      </Row>
      <Row
        title="Daily download limit"
        hint="The most that collecting may download in a day. New games that take off come first, so a low limit still keeps up with them. Games you open yourself do not count."
      >
        <ChoicePills
          label="Daily download limit"
          value={String(settings.dailyGb)}
          options={DAILY_LIMITS.map((l) => ({ id: String(l.id), label: l.label }))}
          onChange={(id) => change({ dailyGb: DAILY_LIMITS.find((l) => String(l.id) === id)!.id })}
        />
      </Row>
      <Row title="Close PlayQuest" hint="It runs quietly in the background until you shut it down or restart the computer.">
        <button
          type="button"
          className={secondaryButton}
          onClick={() => attempt(playStoreService.shutDown().then(onStopped))}
        >
          <Power aria-hidden className="size-4" />
          Shut down
        </button>
      </Row>
    </>
  );
}

export function SettingsPanel() {
  const { app } = useExplorer();
  const [stopped, setStopped] = useState(false);
  if (!app?.editable) return null;

  if (stopped)
    return (
      <div role="alert" className="fixed inset-0 z-[80] grid place-items-center bg-bg p-6 text-center">
        <div>
          <Power aria-hidden className="mx-auto mb-4 size-10 text-muted" strokeWidth={1.5} />
          <p className="font-display text-xl font-semibold">PlayQuest is shut down</p>
          <p className="mt-2 text-muted">You can close this tab. Open PlayQuest.cmd to use it again.</p>
        </div>
      </div>
    );

  return (
    <Dialog.Root>
      <Dialog.Trigger aria-label="Settings" className={iconButton}>
        <SettingsIcon aria-hidden className="size-5" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          className={clsx(
            'thin-scroll fixed inset-x-0 z-50 mx-auto w-full max-w-xl overflow-y-auto bg-surface px-5 pt-4 shadow-2xl sm:px-6',
            'max-sm:bottom-0 max-sm:max-h-[92dvh] max-sm:rounded-t-2xl sm:top-[8vh] sm:max-h-[84vh] sm:rounded-2xl',
            'data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in',
          )}
        >
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="font-display text-xl font-semibold">Settings</Dialog.Title>
            <Dialog.Close aria-label="Close settings" className={`${iconButton} -mr-2`}>
              <X aria-hidden className="size-5" />
            </Dialog.Close>
          </div>
          <Panel app={app} onStopped={() => setStopped(true)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
