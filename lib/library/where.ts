import {
  DAY, GAINS, minimumOf, RATING_TIERS, RELEASED, SIZE_TIERS, SURGES, tokenize, UPDATED, type Filters, type SortId,
} from '../filters.ts';
import { VIRAL_VELOCITY } from '../growth.ts';
import { INSIGHT_IDS, LIMITS, ROUNDING, type Benchmarks, type InsightId } from '../insights.ts';
import { MONETIZATION_TIERS } from '../types.ts';

export interface Sql {
  text: string;
  params: (string | number)[];
}

/** The first day that still counts as a new release. The same rule as isViralRelease(). */
const viral = (asOf: string) =>
  `(released >= ${Math.ceil((Date.parse(asOf) - 30 * DAY) / DAY)} AND launchVelocity >= ${VIRAL_VELOCITY})`;

const dayBefore = (asOf: string, days: number) => (Date.parse(asOf) - days * DAY) / DAY;
export const measuredSince = (asOf: string) => Math.floor(Date.parse(asOf) / DAY) - LIMITS.measuredDays;

/** The same rules as reasonsFor() in lib/insights.ts. */
function insight(id: InsightId, asOf: string, benchmarks: Benchmarks): string {
  const measured = `measuredOn >= ${measuredSince(asOf)}`;
  const gain = `installsGained7d >= ${LIMITS.weeklyGain}`;
  const weak = `rating <= ${LIMITS.weakRating}`;
  const rules: Record<InsightId, () => string> = {
    hype: () => `${gain} AND ratingCount >= ${LIMITS.ratings} AND (${weak} OR oneStarPct >= ${LIMITS.oneStarPct} OR rating - recentRating >= ${LIMITS.drop - ROUNDING})`,
    unhappy: () => `${weak} AND installs >= ${LIMITS.unhappy.installs} AND ratingCount >= ${LIMITS.unhappy.ratings} AND ${gain}`,
    rising: () =>
      `released >= ${Math.ceil(dayBefore(asOf, LIMITS.rising.days))} AND chartRank IS NULL
       AND installsGained7d >= ${LIMITS.rising.gain} AND acceleration >= ${LIMITS.rising.acceleration}`,
    retention: () => {
      const { mentions, times } = LIMITS.voices;
      const [loyal, quitting] = ['coalesce(loyal, 0)', 'coalesce(quitting, 0)'];
      const staying = `(${loyal} >= ${mentions} AND ${loyal} >= ${times} * ${quitting})`;
      const leaving = `(${quitting} >= ${mentions} AND ${quitting} > ${times} * ${loyal})`;
      const genres = Object.entries(benchmarks).map(
        ([genre, { growth, ratings }]) =>
          `(genre = '${genre}' AND growthRate7d > ${growth} AND (${staying} OR (ratingCount * 1000.0 / exactInstalls >= ${ratings} AND NOT ${leaving})))`,
      );
      return `released <= ${Math.floor(dayBefore(asOf, LIMITS.retention.days))} AND ratingCount >= ${LIMITS.ratings}
        AND exactInstalls > 0 AND (${genres.join(' OR ') || '0'})`;
    },
  };
  return `(${measured} AND ${rules[id]()})`;
}

/** The same rules as `matches()` in lib/filters.ts, as SQL. A test keeps the two in step. */
export function whereOf(f: Filters, asOf: string, saved: readonly string[], benchmarks: Benchmarks = {}): Sql {
  const parts: string[] = [];
  const params: (string | number)[] = [];
  const add = (sql: string, ...values: (string | number)[]) => {
    parts.push(sql);
    params.push(...values);
  };
  const oneOf = (column: string, values: readonly string[]) =>
    add(`${column} IN (${values.map(() => '?').join(',')})`, ...values);

  for (const token of tokenize(f.q)) add('instr(text, ?) > 0', token);
  if (f.developer) add('developer = ?', f.developer);
  if (f.genres.length) oneOf('genre', f.genres);
  // A missing rating is NULL, and NULL never satisfies a comparison.
  if (f.ratingMin > 1 || f.ratingMax < 5) add('rating BETWEEN ? AND ?', f.ratingMin, f.ratingMax);

  const ranges = (column: string, tiers: readonly { min: number; max: number }[]) =>
    parts.push(
      `(${tiers
        .map((t) => (t.max === Infinity ? `${column} >= ${t.min}` : `(${column} >= ${t.min} AND ${column} < ${t.max})`))
        .join(' OR ')})`,
    );
  if (f.ratingTiers.length) ranges('ratingCount', RATING_TIERS.filter((t) => f.ratingTiers.includes(t.id)));
  if (f.installsMin !== null) add('installs >= ?', f.installsMin);
  if (f.installsMax !== null) add('installs <= ?', f.installsMax);

  if (f.priceType === 'free') parts.push('price = 0');
  if (f.priceType === 'paid') parts.push('price > 0');
  if (f.priceType === 'paid' && f.maxPrice !== null) add('price <= ?', f.maxPrice);
  if (f.priceType === 'sale') parts.push('onSale = 1');

  if (f.noAds) parts.push('hasAds = 0');
  if (f.noIap) parts.push('hasIap = 0');
  for (const key of ['playPass', 'offline', 'multiplayer', 'controller', 'editorsChoice'] as const)
    if (f[key]) parts.push(`${key} = 1`);
  if (f.savedOnly) add('appId IN (SELECT value FROM json_each(?))', JSON.stringify(saved));

  if (f.tiers.length) parts.push(`tier IN (${f.tiers.map((t) => MONETIZATION_TIERS.indexOf(t)).join(',')})`);
  const gain = minimumOf(GAINS, f.gain);
  if (gain !== null) add('installsGained7d >= ?', gain);
  const surge = minimumOf(SURGES, f.surge);
  if (surge !== null) add('growthRate7d >= ?', surge);
  if (f.viral) parts.push(viral(asOf));
  if (f.breakout) parts.push(`((growthRate7d >= 25 AND installsGained7d >= 25000) OR ${viral(asOf)})`);

  if (f.style) add('instr(dna, ?) > 0', `|${f.style}|`);
  for (const id of INSIGHT_IDS) if (f[id]) parts.push(insight(id, asOf, benchmarks));

  const now = Date.parse(asOf);
  const released = RELEASED.find((r) => r.id === f.released);
  if (released && 'days' in released) {
    const limit = now - released.days * DAY;
    if (released.id === 'classic') add('released <= ?', Math.floor(limit / DAY));
    else add('released >= ?', Math.ceil(limit / DAY));
  }
  const updated = UPDATED.find((u) => u.id === f.updated);
  if (updated && 'days' in updated) add('updated >= ?', Math.ceil((now - updated.days * DAY) / DAY));

  if (f.sizes.length) ranges('sizeMb', SIZE_TIERS.filter((t) => f.sizes.includes(t.id)));
  if (f.maxSize !== null) add('sizeMb < ?', f.maxSize);
  if (f.contentRatings.length) oneOf('contentRating', f.contentRatings);
  return { text: parts.length ? parts.join(' AND ') : '1', params };
}

/** The same order as `sortGames()`. */
export function orderOf(sort: SortId, q: string, asOf: string): Sql {
  const query = tokenize(q).join(' ');
  if (sort === 'relevance' && query)
    return {
      text: `CASE WHEN title = ? THEN 40 WHEN substr(title, 1, ?) = ? THEN 30 WHEN instr(title, ?) > 0 THEN 20
             WHEN instr(developerText, ?) > 0 THEN 10 ELSE 0 END + popularity DESC, ratingCount DESC, appId`,
      params: [query, query.length, query, query, query],
    };
  const text: Record<SortId, string> = {
    relevance: 'popularity DESC',
    rating: 'weighted DESC',
    installs: 'installs DESC',
    ratings: 'ratingCount DESC',
    gems: '(rating >= 4.3 AND installs < 1000000) IS TRUE DESC, weighted DESC',
    newest: 'released DESC NULLS LAST',
    updated: 'updated DESC NULLS LAST',
    price: 'price ASC',
    growing: 'installsGained7d DESC',
    surge: 'growthRate7d DESC',
    viral: `${viral(asOf)} IS TRUE DESC, launchVelocity DESC NULLS LAST`,
    climbers: 'rankChange7d DESC NULLS LAST',
    tier: 'tier ASC',
  };
  return { text: `${text[sort]}, ratingCount DESC, appId`, params: [] };
}
