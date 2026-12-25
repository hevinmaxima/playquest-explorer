'use client';

import { Tabs } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { formatDate, formatPrice } from '@/lib/format';
import type { TipKey } from '@/lib/tooltips';
import type { GameDetail } from '@/lib/types';
import { InfoTip } from '../ui/InfoTip';
import { secondaryButton } from '../ui/Message';

const COLLAPSED_LENGTH = 600;

function Description({ game }: { game: GameDetail }) {
  const [expanded, setExpanded] = useState(false);
  const long = game.description.length > COLLAPSED_LENGTH;
  const text = expanded || !long ? game.description : `${game.description.slice(0, COLLAPSED_LENGTH).trimEnd()}…`;
  return (
    <>
      <p className="max-w-prose leading-relaxed break-words whitespace-pre-line">{text || 'No description provided.'}</p>
      {long && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className={`${secondaryButton} mt-4`}>
          {expanded ? 'Show less' : 'Read full description'}
        </button>
      )}
      {game.tags.length > 0 && (
        <ul aria-label="Tags" className="mt-5 flex flex-wrap gap-1.5">
          {game.tags.map((t) => (
            <li key={t} className="rounded-md bg-raised px-2.5 py-1 text-[13px]">{t}</li>
          ))}
        </ul>
      )}
    </>
  );
}

function Fact({ label, tip, children }: { label: string; tip?: TipKey; children: ReactNode }) {
  return (
    <div className="border-b py-3 last:border-b-0 sm:grid sm:grid-cols-[13rem_1fr] sm:gap-4">
      <dt className="flex items-center gap-1.5 text-muted">
        {label}
        {tip && <InfoTip tip={tip} label={label} />}
      </dt>
      <dd className="max-w-prose font-medium max-sm:mt-0.5">{children}</dd>
    </div>
  );
}

function WhatsNew({ game }: { game: GameDetail }) {
  return (
    <>
      <dl className="text-sm">
        <Fact label="Latest version">{game.version ?? 'Varies with device'}</Fact>
        <Fact label="Last updated" tip="updated">{formatDate(game.updated)}</Fact>
        <Fact label="First released" tip="released">{formatDate(game.released)}</Fact>
        <Fact label="Minimum Android" tip="minAndroid">
          {game.minAndroid ? `Android ${game.minAndroid} or newer` : 'Varies with device'}
        </Fact>
      </dl>
      <h4 className="mt-5 mb-2 font-semibold">Changelog</h4>
      <p className="max-w-prose leading-relaxed break-words whitespace-pre-line">
        {game.changelog ?? 'The developer did not add notes for this version.'}
      </p>
    </>
  );
}

const list = (items: string[]) => items.join(', ');

function DataAndMoney({ game }: { game: GameDetail }) {
  const safety = game.dataSafety;
  return (
    <>
      <dl className="text-sm">
        <Fact label="Price" tip="price">{formatPrice(game.price, game.currency)}</Fact>
        <Fact label="Ads" tip="ads">{game.hasAds ? 'Contains ads' : 'No ads declared'}</Fact>
        <Fact label="In-app purchases" tip="iap">
          {game.hasIap ? (game.iapRange ? `${game.iapRange} per item` : 'Yes, price range not listed') : 'None'}
        </Fact>
        <Fact label="Google Play Pass" tip="playPass">{game.playPass ? 'Included' : 'Not included'}</Fact>
        <Fact label="Data collected" tip="dataSafety">
          {!safety ? 'Not available' : safety.collected.length ? list(safety.collected) : 'None declared'}
        </Fact>
        <Fact label="Data shared" tip="dataSafety">
          {!safety ? 'Not available' : safety.shared.length ? list(safety.shared) : 'None declared'}
        </Fact>
        {safety && safety.practices.length > 0 && <Fact label="Security">{list(safety.practices)}</Fact>}
        {game.contentRatingReason && (
          <Fact label="Content rating" tip="contentRating">
            {game.contentRating}: {game.contentRatingReason}
          </Fact>
        )}
      </dl>
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-accent">
        {game.privacyPolicy && (
          <a href={game.privacyPolicy} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">Privacy policy</a>
        )}
        {game.developerWebsite && (
          <a href={game.developerWebsite} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">Developer website</a>
        )}
      </p>
    </>
  );
}

const TABS = [
  { id: 'about', label: 'Description', content: Description },
  { id: 'new', label: 'What’s New', content: WhatsNew },
  { id: 'data', label: 'Data & Monetization', content: DataAndMoney },
];

export function DetailTabs({ game }: { game: GameDetail }) {
  return (
    <Tabs.Root defaultValue="about" className="pt-9">
      <Tabs.List aria-label="About this game" className="flex gap-1 overflow-x-auto border-b [scrollbar-width:none]">
        {TABS.map((t) => (
          <Tabs.Trigger
            key={t.id}
            value={t.id}
            className="-mb-px border-b-2 border-transparent px-3 py-2.5 text-sm font-semibold whitespace-nowrap text-muted -outline-offset-2 hover:text-ink data-[state=active]:border-accent data-[state=active]:text-ink"
          >
            {t.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {TABS.map(({ id, content: Content }) => (
        <Tabs.Content key={id} value={id} className="pt-5">
          <Content game={game} />
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
}
