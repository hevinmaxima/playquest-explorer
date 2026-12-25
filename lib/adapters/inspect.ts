import { analyzeReviews, REVIEW_SAMPLE } from '../behavior';
import { cached } from '../cache';
import { demoBehavior } from '../demo-behavior';
import { fetchDeveloper, fetchNewestReviews, fetchPermissions, fetchSimilar } from '../gplay';
import { toRecentReviews, toRelated, type RawListed } from '../normalize';
import { groupPermissions } from '../permissions';
import { shared } from '../server/store';
import type { DeepBehavior, Game, GameDetail, RelatedGame } from '../types';
import { localeOf, readGoogle } from './google';

const DAY = 86_400_000;
const MAX_LISTED = 20;

export const privacyOf = (detail: GameDetail | null): Omit<DeepBehavior['privacy'], 'permissions'> => {
  const safety = detail?.dataSafety;
  const bare = (types: string[]) => types.map((type) => ({ type, data: type, purpose: '', optional: false }));
  return {
    dataShared: safety?.sharedItems ?? bare(safety?.shared ?? []),
    dataCollected: safety?.collectedItems ?? bare(safety?.collected ?? []),
    securityPractices: safety?.practices ?? [],
    privacyPolicyUrl: detail?.privacyPolicy ?? null,
    // The store page of an app without a declaration reads as completely empty.
    declared: !!safety && safety.collected.length + safety.shared.length + safety.practices.length > 0,
  };
};

/** Everything at once. Each part may fail without taking the others down. */
async function readLive(country: string, appId: string): Promise<DeepBehavior | null> {
  const locale = localeOf(country);
  const optional = <T>(work: Promise<T>) => work.catch((): null => null);
  const page = readGoogle(country, appId);
  const [detail, raw, permissions, similar, studio] = await Promise.all([
    page,
    optional(fetchNewestReviews(appId, REVIEW_SAMPLE, locale)),
    optional(fetchPermissions(appId, locale)),
    optional(fetchSimilar(appId, locale)),
    optional(page.then((d) => (d?.developerId ? fetchDeveloper(d.developerId, MAX_LISTED + 1, locale) : []))),
  ]);
  if (!detail) return null;
  const reviews = raw && toRecentReviews(raw, REVIEW_SAMPLE);
  const listed = (games: RawListed[] | null) =>
    (games ?? []).filter((g) => g.appId && g.appId !== appId).slice(0, MAX_LISTED).map(toRelated);
  return {
    source: 'live',
    partial: [raw, permissions, similar, studio].includes(null),
    fetchedAt: new Date().toISOString(),
    sentiment: reviews && analyzeReviews(reviews, detail.rating),
    reviews: reviews ?? [],
    privacy: { ...privacyOf(detail), permissions: permissions && groupPermissions(permissions) },
    sameGameplay: listed(similar),
    sameDeveloper: listed(studio),
  };
}

const live = shared('inspections', () => ({
  read: cached(
    DAY,
    300,
    (key) => readLive(...(JSON.parse(key) as [string, string])),
    (found) => found !== null && !found.partial,
  ),
}));

interface Known {
  /** What our own catalog says about the game. */
  game: Game | null;
  /** Bundled details, for when Google Play is out of reach. */
  detail: () => Promise<GameDetail | null>;
  find: (appId: string) => Game | null;
}

/**
 * Reads what recent players say, what the game may access, and which games are related. Called only
 * when somebody opens a game. Falls back to clearly marked demo figures when Google cannot be reached.
 */
export async function inspectGame(country: string, appId: string, known: Known): Promise<DeepBehavior | null> {
  try {
    const found = await live.read(JSON.stringify([country, appId]));
    // Apps that are not games, such as a studio's companion app, are of no use here.
    const enrich = (g: RelatedGame): RelatedGame => ({ ...g, ...known.find(g.appId) });
    return found && { ...found, sameGameplay: found.sameGameplay.map(enrich), sameDeveloper: found.sameDeveloper.map(enrich) };
  } catch (error) {
    if (!known.game) throw error;
    const detail = await known.detail();
    return demoBehavior(known.game, detail, privacyOf(detail));
  }
}
