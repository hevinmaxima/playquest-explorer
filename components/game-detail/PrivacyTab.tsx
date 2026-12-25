'use client';

import { ChevronDown, ExternalLink, Lock, Share2, Smartphone } from 'lucide-react';
import { Accordion } from 'radix-ui';
import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { DeepBehavior, GameDetail, SafetyItem } from '@/lib/types';
import { Section } from './Section';
import { card, Skeleton, Unavailable } from './shared';
import type { Inspection } from './useInspection';

function Column({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="bg-surface p-5">
      <h4 className="mb-3 flex items-center gap-2 font-semibold">
        <Icon aria-hidden className="size-4 text-muted" />
        {title}
      </h4>
      {children}
    </div>
  );
}

function Items({ items, none }: { items: SafetyItem[]; none: string }) {
  if (items.length === 0) return <p className="text-sm text-muted">{none}</p>;
  const types = [...new Set(items.map((i) => i.type))];
  return (
    <ul className="space-y-3 text-sm">
      {types.map((type) => {
        const parts = items.filter((i) => i.type === type && (i.data !== type || i.purpose));
        return (
          <li key={type}>
            <p className="font-medium">{type}</p>
            {parts.map((p) => (
              <p key={p.data} className="text-muted">
                {/* Some kinds, such as device ids, have no parts of their own. */}
                {[p.data !== type && p.data, p.optional && '(optional)', p.purpose && `for ${p.purpose.toLowerCase()}`].filter(Boolean).join(' ')}
              </p>
            ))}
          </li>
        );
      })}
    </ul>
  );
}

function SafetyMatrix({ privacy }: { privacy: DeepBehavior['privacy'] }) {
  if (!privacy.declared)
    return <p className={`${card} text-sm`}>No data safety declaration could be found for this game, so nothing is known about the data it handles.</p>;
  return (
    <div className="grid gap-px overflow-hidden rounded-2xl border bg-line md:grid-cols-3">
      <Column icon={Share2} title="Shared with 3rd parties">
        <Items items={privacy.dataShared} none="The developer says no data is shared." />
      </Column>
      <Column icon={Smartphone} title="Collected">
        <Items items={privacy.dataCollected} none="The developer says no data is collected." />
      </Column>
      <Column icon={Lock} title="Security practices">
        {privacy.securityPractices.length > 0 ? (
          <ul className="list-disc space-y-2 pl-4 text-sm">
            {privacy.securityPractices.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">None declared.</p>
        )}
      </Column>
    </div>
  );
}

function Permissions({ groups }: { groups: NonNullable<DeepBehavior['privacy']['permissions']> }) {
  if (groups.length === 0) return <p className="text-muted">Google Play lists no permissions for this game.</p>;
  return (
    <Accordion.Root type="multiple" className="overflow-hidden rounded-2xl border bg-surface">
      {groups.map((g) => (
        <Accordion.Item key={g.id} value={g.id} className="border-b last:border-b-0">
          <Accordion.Header>
            <Accordion.Trigger className="group flex w-full items-center gap-3 px-5 py-3.5 text-left -outline-offset-2 hover:bg-raised">
              <span className="font-semibold">{g.label}</span>
              <span className="text-[13px] text-muted tabular-nums">
                {g.permissions.length} {g.permissions.length === 1 ? 'permission' : 'permissions'}
              </span>
              <ChevronDown aria-hidden className="ml-auto size-4 shrink-0 text-muted transition-transform group-data-[state=open]:rotate-180" />
            </Accordion.Trigger>
          </Accordion.Header>
          <Accordion.Content className="px-5 pb-4 text-sm">
            <p className="max-w-prose">{g.explanation}</p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-muted">
              {g.permissions.map((p) => (
                <li key={p} className="first-letter:uppercase">{p}</li>
              ))}
            </ul>
          </Accordion.Content>
        </Accordion.Item>
      ))}
    </Accordion.Root>
  );
}

export function PrivacyTab({ detail, inspection, onRetry }: { detail: GameDetail | null; inspection: Inspection; onRetry: () => void }) {
  const { status, behavior } = inspection;
  if (status === 'loading') return <Skeleton label="Reading the data safety declaration" heights={['h-48', 'h-40']} />;
  const privacy = behavior?.privacy;
  const policy = privacy?.privacyPolicyUrl ?? detail?.privacyPolicy;
  return (
    <>
      <Section title="Data safety" tip="dataSafety">
        {privacy ? <SafetyMatrix privacy={privacy} /> : <Unavailable onRetry={onRetry}>The data safety declaration couldn’t be read right now.</Unavailable>}
        {policy && (
          <a href={policy} target="_blank" rel="noopener noreferrer nofollow" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-accent underline underline-offset-4">
            Read the privacy policy
            <ExternalLink aria-hidden className="size-3.5" />
          </a>
        )}
      </Section>
      <Section title="Android permissions" tip="permissions">
        {privacy?.permissions ? <Permissions groups={privacy.permissions} /> : <Unavailable onRetry={onRetry}>The list of permissions couldn’t be read right now.</Unavailable>}
      </Section>
    </>
  );
}
