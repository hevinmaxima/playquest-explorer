import type { DeepBehavior, Game, GameDetail } from './types.ts';

export interface Verdict {
  id: string;
  label: string;
  tone: 'good' | 'bad' | 'neutral';
  /** What the badge is based on. */
  reason: string;
}

const DAY = 86_400_000;
export const DRIFT_WARNING = -0.5;

/** Short conclusions for the header. Each one names the facts behind it. */
export function verdictsFor(g: Game, detail: GameDetail | null, behavior: DeepBehavior | null, today: string): Verdict[] {
  const verdicts: Verdict[] = [];
  const add = (id: string, label: string, tone: Verdict['tone'], reason: string) => verdicts.push({ id, label, tone, reason });
  const sinceUpdate = g.updated ? (Date.parse(today) - Date.parse(g.updated)) / DAY : null;
  const drift = behavior?.sentiment?.scoreDrift ?? null;
  const demo = (simulated: boolean) => (simulated ? ' (demo)' : '');
  const demoReviews = behavior?.source === 'demo';

  if (g.isBreakout)
    add('breakout', `Viral Breakout${demo(g.growthSource === 'demo')}`, 'good', 'Growing unusually fast for its size or age.');
  if (g.hasIap && sinceUpdate !== null && sinceUpdate <= 30)
    add('liveops', 'Active Live-Ops', 'good', 'Updated within the last 30 days and sells items in the game.');
  if (sinceUpdate !== null && sinceUpdate > 730)
    add('stale', 'Rarely Updated', 'bad', 'No update for more than two years.');
  if (drift !== null && drift <= DRIFT_WARNING)
    add('drop', `Recent Rating Drop${demo(demoReviews)}`, 'bad', `Recent reviews average ${Math.abs(drift).toFixed(1)} stars below the all-time rating.`);
  if (g.monetizationTier === 'Heavy Live-Ops / High IAP Ceiling')
    add('heavy', 'Heavy IAP Economy', 'bad', 'Single purchases go up to $50 or more.');
  if (!g.hasAds) add('noads', 'No Ads', 'good', 'The developer declares no advertising.');
  const safety = detail?.dataSafety;
  // A declaration without anything in it, not even practices, is more likely missing than spotless.
  if (safety && safety.shared.length === 0 && safety.collected.length <= 1 && safety.collected.length + safety.practices.length > 0)
    add('privacy', 'Low Privacy Footprint', 'good', 'The developer declares that no data is shared and little or none is collected.');
  return verdicts;
}
