import { seededRandom } from './demo.ts';
import type { DeepBehavior, Game, GameDetail } from './types.ts';

/**
 * Stands in for the live look-ups when Google Play is out of reach. The percentages are simulated
 * and marked as demo. Reviews are only ever real ones: none are made up, and neither are answers by
 * a studio or statements about the data it collects.
 */
export function demoBehavior(
  g: Game,
  detail: GameDetail | null,
  privacy: Omit<DeepBehavior['privacy'], 'permissions'>,
): DeepBehavior {
  const random = seededRandom(`behavior:${g.appId}`);
  const heavy = g.monetizationTier === 'Heavy Live-Ops / High IAP Ceiling';
  const upTo = (most: number) => Math.round(random() ** 1.5 * most);
  const drift = Math.round((random() * 1.5 - 1) * 10) / 10;
  const recent = g.rating === null ? null : Math.round(Math.min(5, Math.max(1, g.rating + drift)) * 10) / 10;
  return {
    source: 'demo',
    partial: false,
    fetchedAt: new Date().toISOString(),
    sentiment: {
      sampleSize: 60,
      recentAverageScore: recent,
      scoreDrift: recent === null || g.rating === null ? null : Math.round((recent - g.rating) * 10) / 10,
      developerReplyRatePct: upTo(70),
      behaviorFlags: {
        forcedAds: g.hasAds ? 5 + upTo(35) : 0,
        payToWin: g.hasIap ? upTo(heavy ? 35 : 12) : upTo(2),
        crashes: upTo(22),
        battery: upTo(8),
        f2pFriendly: g.price > 0 ? 0 : upTo(heavy ? 10 : 25),
        offlineFriendly: g.offline ? 3 + upTo(20) : 0,
      },
    },
    reviews: detail?.reviews ?? [],
    privacy: { ...privacy, permissions: null },
    sameGameplay: [],
    sameDeveloper: [],
  };
}
