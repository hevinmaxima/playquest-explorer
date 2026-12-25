import { ceilingInDollars } from './monetization.ts';
import type { Game, RelatedGame } from './types.ts';

const MAX_PILLS = 3;

/** How a suggestion differs from the open game, best news first. Unknown facts are never compared. */
export function comparisons(current: Game, other: RelatedGame): string[] {
  const pills: string[] = [];
  const better = (other.rating ?? 0) - (current.rating ?? Infinity);
  if (better >= 0.095) pills.push(`★ +${better.toFixed(1)} Higher`);
  if (current.hasAds && other.hasAds === false) pills.push('No Ads');
  if (current.hasIap && other.hasIap === false) pills.push('No IAP');
  else if (other.hasIap && other.currency === current.currency) {
    const [mine, theirs] = [ceilingInDollars(current), ceilingInDollars({ ...other, hasIap: true, iapRange: other.iapRange ?? null })];
    if (mine && theirs && theirs <= mine * 0.6) pills.push('Lower IAP Ceiling');
  }
  if (current.sizeMb && other.sizeMb && other.sizeMb <= current.sizeMb * 0.8) pills.push('Smaller Size');
  const measured = current.growthSource !== 'none' && other.growthSource === current.growthSource;
  if (measured && (other.growthRate7d ?? 0) >= Math.max(1, current.growthRate7d * 1.5)) pills.push(current.growthSource === 'demo' ? 'Faster Growing (demo)' : 'Faster Growing');
  if (!current.offline && other.offline) pills.push('Works Offline');
  if (current.price > 0 && other.price === 0) pills.push('Free');
  return pills.slice(0, MAX_PILLS);
}
