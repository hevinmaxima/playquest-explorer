import type { ReactNode } from 'react';
import { Award, Gamepad2, Ticket, Users, WifiOff } from 'lucide-react';
import { formatInstalls, formatNumber, formatSize, monetizationSummary } from '@/lib/format';
import type { TipKey } from '@/lib/tooltips';
import type { Game } from '@/lib/types';
import { InfoTip } from '../ui/InfoTip';

function Metric({ label, tip, children }: { label: string; tip: TipKey; children: ReactNode }) {
  return (
    <div className="bg-surface p-4">
      <dt className="flex items-center gap-1.5 text-[13px] text-muted">
        {label}
        <InfoTip tip={tip} label={label} />
      </dt>
      <dd className="mt-1 font-display text-xl font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

const BADGES = [
  { key: 'offline', icon: WifiOff, label: 'Offline playable', tip: 'offline' },
  { key: 'multiplayer', icon: Users, label: 'Multiplayer', tip: 'multiplayer' },
  { key: 'controller', icon: Gamepad2, label: 'Controller support', tip: 'controller' },
  { key: 'editorsChoice', icon: Award, label: 'Editor’s Choice', tip: 'editorsChoice' },
  { key: 'playPass', icon: Ticket, label: 'Play Pass', tip: 'playPass' },
] as const;

export function Metrics({ game }: { game: Game }) {
  const badges = BADGES.filter((b) => game[b.key]);
  return (
    <>
      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-line sm:grid-cols-3">
        <Metric label="Star rating" tip="rating">{game.rating === null ? 'New' : `${game.rating.toFixed(1)} ★`}</Metric>
        <Metric label="Total ratings" tip="ratingCount">{formatNumber(game.ratingCount)}</Metric>
        <Metric label="Download tier" tip="installs">{formatInstalls(game.installs)}</Metric>
        <Metric label="Exact tracked installs" tip="exactInstalls">
          {game.realInstalls === null ? 'Not read yet' : formatNumber(game.realInstalls)}
          {game.demoInstalls && <span className="ml-2 font-sans text-xs font-normal text-muted">demo</span>}
        </Metric>
        <Metric label="App size" tip="size">{formatSize(game.sizeMb)}</Metric>
        <div className="bg-surface p-4">
          <dt className="flex items-center gap-1.5 text-[13px] text-muted">
            Monetization
            <InfoTip tip="iap" label="Monetization" />
          </dt>
          <dd className="mt-1 font-medium">{monetizationSummary(game)}</dd>
        </div>
      </dl>
      {badges.length > 0 && (
        <ul aria-label="Features" className="mt-3 flex flex-wrap gap-2">
          {badges.map(({ key, icon: Icon, label, tip }) => (
            <li key={key} className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-[13px] font-medium text-accent">
              <Icon aria-hidden className="size-4" />
              {label}
              <InfoTip tip={tip} label={label} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
