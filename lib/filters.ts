import { formatInstalls, formatPrice, genreLabel, isOnSale } from './format.ts';
import { isBreakout, isViralRelease } from './growth.ts';
import { benchmarkRows, benchmarksOf, INSIGHT_IDS, INSIGHTS, reasonsFor, type Benchmarks } from './insights.ts';
import { TIER_INFO } from './monetization.ts';
import { GENRES, MONETIZATION_TIERS, type ContentRating, type Game, type Genre, type MonetizationTier } from './types.ts';

/* ---------- Options ---------- */

export const RATING_TIERS = [
  { id: 'lt1k', label: '< 1K', min: 0, max: 1e3 },
  { id: '1k', label: '1K–10K', min: 1e3, max: 1e4 },
  { id: '10k', label: '10K–100K', min: 1e4, max: 1e5 },
  { id: '100k', label: '100K–1M', min: 1e5, max: 1e6 },
  { id: '1m', label: '1M+', min: 1e6, max: Infinity },
] as const;
export type RatingTier = (typeof RATING_TIERS)[number]['id'];

/** Google Play milestones offered on the download slider. */
export const INSTALL_STEPS = [1e4, 1e5, 5e5, 1e6, 1e7, 5e7, 1e8, 5e8, 1e9] as const;

export const SIZE_TIERS = [
  { id: 's', label: '< 100 MB (Lightweight)', short: '< 100 MB', min: 0, max: 100 },
  { id: 'm', label: '100 MB – 500 MB', short: '100–500 MB', min: 100, max: 500 },
  { id: 'l', label: '500 MB – 1 GB', short: '500 MB – 1 GB', min: 500, max: 1000 },
  { id: 'xl', label: '1 GB+', short: '1 GB+', min: 1000, max: Infinity },
] as const;
export type SizeTier = (typeof SIZE_TIERS)[number]['id'];

export const PRICE_TYPES = [
  { id: 'all', label: 'All' },
  { id: 'free', label: 'Free' },
  { id: 'paid', label: 'Paid' },
  { id: 'sale', label: 'On sale' },
] as const;
export type PriceType = (typeof PRICE_TYPES)[number]['id'];

export interface PriceScale {
  min: number;
  /** Prices above this are grouped as "and up". */
  max: number;
  step: number;
  currency: string;
}
const DOLLARS: PriceScale = { min: 0.99, max: 20, step: 0.01, currency: 'USD' };

/** A $0.99–$20 slider is useless for yen or rupees, so other currencies follow the actual prices. */
export function priceScaleOf(sortedPrices: number[], currency = 'USD'): PriceScale {
  if (currency === 'USD' || sortedPrices.length === 0) return DOLLARS;
  return priceScaleFrom(sortedPrices[0]!, sortedPrices[Math.floor(sortedPrices.length * 0.95)]!, currency);
}

export function priceScaleFrom(low: number, high: number, currency: string): PriceScale {
  if (currency === 'USD') return DOLLARS;
  const magnitude = 10 ** Math.floor(Math.log10(high));
  const max = Math.ceil(high / magnitude) * magnitude;
  const step = max / 200;
  return { min: Math.max(step, Math.floor(low / step) * step), max, step, currency };
}

export const RELEASED = [
  { id: 'any', label: 'Any time' },
  { id: '30d', label: 'Last 30 days', days: 30 },
  { id: '90d', label: 'Last 90 days', days: 90 },
  { id: '6m', label: 'Last 6 months', days: 183 },
  { id: '1y', label: 'Last 1 year', days: 365 },
  { id: 'classic', label: 'Classic (3+ years)', days: 1096 },
] as const;
export type Released = (typeof RELEASED)[number]['id'];

export const UPDATED = [
  { id: 'any', label: 'Any time' },
  { id: '30d', label: 'Within 30 days', days: 30 },
  { id: '6m', label: 'Within 6 months', days: 183 },
  { id: '1y', label: 'Within 1 year', days: 365 },
] as const;
export type Updated = (typeof UPDATED)[number]['id'];

/** New downloads in the past 7 days. */
export const GAINS = [
  { id: 'any', label: 'Any' },
  { id: '10k', label: '10K+ / wk', min: 1e4 },
  { id: '50k', label: '50K+ / wk', min: 5e4 },
  { id: '100k', label: '100K+ / wk', min: 1e5 },
  { id: '500k', label: '500K+ / wk', min: 5e5 },
  { id: '1m', label: '1M+ / wk', min: 1e6 },
] as const;
export type Gain = (typeof GAINS)[number]['id'];

/** Growth over the past 7 days, in percent. */
export const SURGES = [
  { id: 'any', label: 'Any' },
  { id: '10', label: '+10%', min: 10 },
  { id: '25', label: '+25%', min: 25 },
  { id: '50', label: '+50%', min: 50 },
  { id: '100', label: '+100% (2x Breakout)', min: 100 },
] as const;
export type Surge = (typeof SURGES)[number]['id'];

/** The lower limit behind an option, or null for "Any". */
export const minimumOf = (options: readonly { id: string; min?: number }[], id: string) =>
  options.find((o) => o.id === id)?.min ?? null;

export const TOGGLES = {
  noAds: 'No Ads',
  noIap: 'No In-App Purchases',
  playPass: 'Google Play Pass Included',
  offline: 'Offline Playable',
  multiplayer: 'Multiplayer / Co-op',
  controller: 'Controller Support',
  editorsChoice: "Editor's Choice",
  viral: 'Viral New Releases',
  breakout: 'Breakout Hits',
  ...INSIGHTS,
  savedOnly: 'Saved games only',
} as const;
export type ToggleKey = keyof typeof TOGGLES;

/* ---------- State ---------- */

export interface Filters extends Record<ToggleKey, boolean> {
  q: string;
  developer: string;
  genres: Genre[];
  ratingMin: number;
  ratingMax: number;
  ratingTiers: RatingTier[];
  installsMin: number | null;
  installsMax: number | null;
  priceType: PriceType;
  /** Only applied while `priceType` is "paid". */
  maxPrice: number | null;
  released: Released;
  updated: Updated;
  sizes: SizeTier[];
  /** Exclusive cap in MB. */
  maxSize: number | null;
  contentRatings: Exclude<ContentRating, 'Unrated'>[];
  gain: Gain;
  surge: Surge;
  tiers: MonetizationTier[];
  /** One gameplay style from lib/dna.ts, or empty. */
  style: string;
}

export const DEFAULT_FILTERS: Filters = {
  q: '',
  developer: '',
  genres: [],
  ratingMin: 1,
  ratingMax: 5,
  ratingTiers: [],
  installsMin: null,
  installsMax: null,
  priceType: 'all',
  maxPrice: null,
  noAds: false,
  noIap: false,
  playPass: false,
  offline: false,
  multiplayer: false,
  controller: false,
  editorsChoice: false,
  viral: false,
  breakout: false,
  hype: false,
  unhappy: false,
  rising: false,
  retention: false,
  savedOnly: false,
  released: 'any',
  updated: 'any',
  sizes: [],
  maxSize: null,
  contentRatings: [],
  gain: 'any',
  surge: 'any',
  tiers: [],
  style: '',
};

/** Facts about the environment, as opposed to choices made by the user. */
export interface FilterContext {
  asOf: string;
  saved: ReadonlySet<string>;
  /** What is typical of each genre. Worked out from the games when it is left out. */
  benchmarks?: Benchmarks;
}

/* ---------- Matching: OR inside a filter, AND between filters ---------- */

export const normalizeText = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const tokenize = (q: string) => normalizeText(q).split(/\s+/).filter(Boolean);

/** Remembered per game, because every keystroke searches thousands of them. */
const searchTexts = new WeakMap<Game, string>();
export function searchText(g: Game) {
  let text = searchTexts.get(g);
  if (text === undefined) {
    text = normalizeText([g.title, g.developer, genreLabel(g.genre), ...g.tags].join(' '));
    searchTexts.set(g, text);
  }
  return text;
}

export const DAY = 86_400_000;
const ageInDays = (iso: string, asOf: string) => (Date.parse(asOf) - Date.parse(iso)) / DAY;

function matchesRelease(g: Game, released: Released, asOf: string) {
  if (released === 'any') return true;
  if (!g.released) return false;
  const age = ageInDays(g.released, asOf);
  const days = RELEASED.find((r) => r.id === released && 'days' in r) as { days: number };
  return released === 'classic' ? age >= days.days : age <= days.days;
}

function matchesUpdate(g: Game, updated: Updated, asOf: string) {
  if (updated === 'any') return true;
  if (!g.updated) return false;
  const option = UPDATED.find((u) => u.id === updated && 'days' in u) as { days: number };
  return ageInDays(g.updated, asOf) <= option.days;
}

export function matches(g: Game, f: Filters, ctx: FilterContext): boolean {
  if (f.q) {
    const text = searchText(g);
    if (!tokenize(f.q).every((t) => text.includes(t))) return false;
  }
  if (f.developer && g.developer !== f.developer) return false;
  if (f.genres.length && !f.genres.includes(g.genre)) return false;

  const ratingActive = f.ratingMin > 1 || f.ratingMax < 5;
  if (ratingActive && (g.rating === null || g.rating < f.ratingMin || g.rating > f.ratingMax)) return false;
  if (
    f.ratingTiers.length &&
    !RATING_TIERS.some((t) => f.ratingTiers.includes(t.id) && g.ratingCount >= t.min && g.ratingCount < t.max)
  )
    return false;

  if (f.installsMin !== null && g.installs < f.installsMin) return false;
  if (f.installsMax !== null && g.installs > f.installsMax) return false;

  if (f.priceType === 'free' && g.price > 0) return false;
  if (f.priceType === 'paid' && (g.price === 0 || (f.maxPrice !== null && g.price > f.maxPrice))) return false;
  if (f.priceType === 'sale' && !isOnSale(g)) return false;

  if (f.noAds && g.hasAds) return false;
  if (f.noIap && g.hasIap) return false;
  if (f.playPass && !g.playPass) return false;
  if (f.offline && !g.offline) return false;
  if (f.multiplayer && !g.multiplayer) return false;
  if (f.controller && !g.controller) return false;
  if (f.editorsChoice && !g.editorsChoice) return false;
  if (f.savedOnly && !ctx.saved.has(g.appId)) return false;

  if (f.tiers.length && !f.tiers.includes(g.monetizationTier)) return false;
  if (g.installsGained7d < (minimumOf(GAINS, f.gain) ?? -Infinity)) return false;
  if (g.growthRate7d < (minimumOf(SURGES, f.surge) ?? -Infinity)) return false;
  if (f.viral && !isViralRelease(g, ctx.asOf)) return false;
  if (f.breakout && !isBreakout(g, ctx.asOf)) return false;
  if (f.style && !g.gameplayDNA.includes(f.style)) return false;
  const context = { asOf: ctx.asOf, benchmarks: ctx.benchmarks ?? {} };
  if (INSIGHT_IDS.some((id) => f[id] && !reasonsFor(id, g, context))) return false;

  if (!matchesRelease(g, f.released, ctx.asOf)) return false;
  if (!matchesUpdate(g, f.updated, ctx.asOf)) return false;

  if (f.sizes.length || f.maxSize !== null) {
    const size = g.sizeMb;
    if (size === null) return false;
    if (f.sizes.length && !SIZE_TIERS.some((t) => f.sizes.includes(t.id) && size >= t.min && size < t.max))
      return false;
    if (f.maxSize !== null && size >= f.maxSize) return false;
  }
  if (f.contentRatings.length && !(f.contentRatings as ContentRating[]).includes(g.contentRating)) return false;
  return true;
}

/** `games` has to be the whole catalog, because some filters compare a game with the rest of its genre. */
export function filterGames(games: Game[], f: Filters, ctx: FilterContext) {
  const context = f.retention && !ctx.benchmarks ? { ...ctx, benchmarks: benchmarksOf(benchmarkRows(games, ctx.asOf)) } : ctx;
  return games.filter((g) => matches(g, f, context));
}

/** How many games each genre would show given every *other* active filter. */
export function genreCounts(games: Game[], f: Filters, ctx: FilterContext): Record<Genre, number> {
  const counts = Object.fromEntries(GENRES.map((g) => [g.id, 0])) as Record<Genre, number>;
  for (const g of filterGames(games, { ...f, genres: [] }, ctx)) counts[g.genre]++;
  return counts;
}

/* ---------- Sorting ---------- */

export const SORTS = [
  { id: 'relevance', label: 'Relevance' },
  { id: 'rating', label: 'Highest Rated' },
  { id: 'installs', label: 'Most Downloads' },
  { id: 'ratings', label: 'Most Ratings' },
  { id: 'gems', label: 'Hidden Gems' },
  { id: 'newest', label: 'Newest Releases' },
  { id: 'updated', label: 'Recently Updated' },
  { id: 'price', label: 'Lowest Price' },
  { id: 'growing', label: 'Fastest Growing (7-Day Downloads)' },
  { id: 'surge', label: 'Highest Growth %' },
  { id: 'viral', label: 'Viral New Releases' },
  { id: 'climbers', label: 'Biggest Chart Climbers' },
  { id: 'tier', label: 'Monetization (Lightest First)' },
] as const;
export type SortId = (typeof SORTS)[number]['id'];

export const isHiddenGem = (g: Game) => (g.rating ?? 0) >= 4.3 && g.installs < 1e6;

/** Pulls scores built on few ratings toward the average, so 5.0 from 12 people is not "best". */
export function weightedRating(g: Game) {
  const prior = 4.2;
  const weight = 500;
  return ((g.rating ?? prior) * g.ratingCount + prior * weight) / (g.ratingCount + weight);
}

export const popularityOf = (g: Game) => Math.log10(g.installs + 1) / 9 + (weightedRating(g) - 3) / 2;

function relevance(g: Game, q: string) {
  const popularity = popularityOf(g);
  if (!q) return popularity;
  const title = normalizeText(g.title);
  const query = tokenize(q).join(' ');
  let match = 0;
  if (title === query) match = 40;
  else if (title.startsWith(query)) match = 30;
  else if (title.includes(query)) match = 20;
  else if (normalizeText(g.developer).includes(query)) match = 10;
  return match + popularity;
}

/** Sorts that compare growth, which most games have no history for. */
export const GROWTH_SORTS: readonly SortId[] = ['growing', 'surge', 'viral', 'climbers'];

export function sortGames(games: Game[], sort: SortId, q = '', asOf = new Date().toISOString()): Game[] {
  const score: Record<SortId, (g: Game) => number> = {
    relevance: (g) => relevance(g, q),
    rating: weightedRating,
    installs: (g) => g.installs,
    ratings: (g) => g.ratingCount,
    gems: (g) => (isHiddenGem(g) ? 100 : 0) + weightedRating(g),
    newest: (g) => (g.released ? Date.parse(g.released) : -Infinity),
    updated: (g) => (g.updated ? Date.parse(g.updated) : -Infinity),
    price: (g) => -g.price,
    growing: (g) => g.installsGained7d,
    surge: (g) => g.growthRate7d,
    viral: (g) => (isViralRelease(g, asOf) ? 1e12 : 0) + (g.launchVelocity ?? -1),
    climbers: (g) => g.rankChange7d ?? -Infinity,
    tier: (g) => -MONETIZATION_TIERS.indexOf(g.monetizationTier),
  };
  return games
    .map((game) => ({ game, score: score[sort](game) }))
    .sort((a, b) =>
      a.score === b.score
        ? b.game.ratingCount - a.game.ratingCount || a.game.title.localeCompare(b.game.title)
        : b.score - a.score,
    )
    .map((x) => x.game);
}

/* ---------- Active filter chips ---------- */

export interface FilterChip {
  id: string;
  label: string;
  /** Patch that removes just this chip. */
  clear: Partial<Filters>;
}

function without<T>(list: T[], item: T) {
  return list.filter((x) => x !== item);
}

export function activeChips(f: Filters, currency = 'USD'): FilterChip[] {
  const chips: FilterChip[] = [];
  const add = (id: string, label: string, clear: Partial<Filters>) => chips.push({ id, label, clear });

  if (f.q) add('q', `Search: “${f.q}”`, { q: '' });
  if (f.developer) add('developer', `Developer: ${f.developer}`, { developer: '' });
  for (const g of f.genres) add(`genre-${g}`, genreLabel(g), { genres: without(f.genres, g) });
  if (f.ratingMin > 1 || f.ratingMax < 5) {
    const label =
      f.ratingMax === 5
        ? `${f.ratingMin.toFixed(1)}+ ★`
        : `${f.ratingMin.toFixed(1)}–${f.ratingMax.toFixed(1)} ★`;
    add('rating', label, { ratingMin: 1, ratingMax: 5 });
  }
  for (const t of RATING_TIERS)
    if (f.ratingTiers.includes(t.id))
      add(`tier-${t.id}`, `${t.label} ratings`, { ratingTiers: without(f.ratingTiers, t.id) });
  if (f.installsMin !== null || f.installsMax !== null) {
    const min = f.installsMin !== null ? formatInstalls(f.installsMin) : null;
    const max = f.installsMax !== null ? formatInstalls(f.installsMax) : null;
    const label = min && max ? `${min} to ${max} installs` : min ? `${min} installs` : `Up to ${max} installs`;
    add('installs', label, { installsMin: null, installsMax: null });
  }
  if (f.priceType !== 'all') {
    const cap = f.priceType === 'paid' && f.maxPrice !== null ? ` up to ${formatPrice(f.maxPrice, currency)}` : '';
    add('price', `${PRICE_TYPES.find((p) => p.id === f.priceType)!.label}${cap}`, {
      priceType: 'all',
      maxPrice: null,
    });
  }
  if (f.style) add('style', f.style, { style: '' });
  for (const t of f.tiers) add(`money-${t}`, TIER_INFO[t].short, { tiers: without(f.tiers, t) });
  if (f.gain !== 'any') add('gain', `Gained ${GAINS.find((x) => x.id === f.gain)!.label}`, { gain: 'any' });
  if (f.surge !== 'any') add('surge', `Grew ${SURGES.find((x) => x.id === f.surge)!.label}`, { surge: 'any' });
  for (const key of Object.keys(TOGGLES) as ToggleKey[]) if (f[key]) add(key, TOGGLES[key], { [key]: false });
  if (f.released !== 'any')
    add('released', `Released: ${RELEASED.find((r) => r.id === f.released)!.label}`, { released: 'any' });
  if (f.updated !== 'any')
    add('updated', `Updated: ${UPDATED.find((u) => u.id === f.updated)!.label}`, { updated: 'any' });
  for (const t of SIZE_TIERS)
    if (f.sizes.includes(t.id)) add(`size-${t.id}`, t.short, { sizes: without(f.sizes, t.id) });
  if (f.maxSize !== null) add('maxSize', `Under ${f.maxSize} MB`, { maxSize: null });
  for (const c of f.contentRatings)
    add(`content-${c}`, `Rated ${c}`, { contentRatings: without(f.contentRatings, c) });
  return chips;
}

/** Whether these filters use facts that are missing until a game's own page has been read. */
export const needsCheckedGames = (f: Filters) =>
  f.ratingMin > 1 || f.ratingMax < 5 || f.priceType === 'sale' || f.contentRatings.length > 0 ||
  f.playPass || f.offline || f.multiplayer || f.controller || f.editorsChoice;

/** Whether these filters compare growth, which needs a history. */
export const needsGrowth = (f: Filters) => f.gain !== 'any' || f.surge !== 'any' || f.breakout;

/** Whether these filters judge a game, which only works for those whose growth was measured lately. */
export const usesInsights = (f: Filters) => INSIGHT_IDS.some((id) => f[id]);

/* ---------- Zero-result help ---------- */

export interface Suggestion {
  label: string;
  patch: Partial<Filters>;
  count: number;
}

/** Answers "what would these filters show?", from memory or from the database. */
export type Probe = (filters: Filters) => { count: number; bestRating: number };

/** Single changes that would bring results back, most productive first. */
export function suggestRelaxations(f: Filters, currency: string, probe: Probe, limit = 4): Suggestion[] {
  const suggestions: Suggestion[] = [];
  const consider = (label: string, patch: Partial<Filters>) => {
    const { count } = probe({ ...f, ...patch });
    if (count > 0) suggestions.push({ label, patch, count });
  };

  if (f.ratingMin > 1) {
    const best = probe({ ...f, ratingMin: 1 }).bestRating;
    if (best >= 1 && best < f.ratingMin)
      consider(`Lower minimum rating to ${best.toFixed(1)}`, { ratingMin: best });
  }
  if (f.genres.length > 1) consider('Include all genres', { genres: [] });
  for (const chip of activeChips(f, currency)) {
    const isOneOfMany = Object.values(chip.clear).some((v) => Array.isArray(v) && v.length > 0);
    // Dropping one of several OR options can only shrink the results.
    if (!isOneOfMany) consider(`Clear “${chip.label}”`, chip.clear);
  }
  return suggestions.sort((a, b) => b.count - a.count).slice(0, limit);
}
