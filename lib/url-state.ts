import { STYLES } from './dna.ts';
import {
  DEFAULT_FILTERS,
  GAINS,
  INSTALL_STEPS,
  PRICE_TYPES,
  RATING_TIERS,
  RELEASED,
  SIZE_TIERS,
  SORTS,
  SURGES,
  UPDATED,
  type Filters,
  type SortId,
  type ToggleKey,
} from './filters.ts';
import { CONTENT_RATINGS, GENRES, MONETIZATION_TIERS } from './types.ts';

export type ViewMode = 'grid' | 'table';

export interface ExplorerState {
  filters: Filters;
  sort: SortId;
  view: ViewMode;
}

export const DEFAULT_STATE: ExplorerState = { filters: DEFAULT_FILTERS, sort: 'relevance', view: 'grid' };

const TOGGLE_PARAMS: Record<ToggleKey, string> = {
  noAds: 'noads',
  noIap: 'noiap',
  playPass: 'pass',
  offline: 'offline',
  multiplayer: 'mp',
  controller: 'pad',
  editorsChoice: 'choice',
  viral: 'viral',
  breakout: 'hot',
  hype: 'hype',
  unhappy: 'unhappy',
  rising: 'rising',
  retention: 'keep',
  savedOnly: 'saved',
};
const TOGGLE_KEYS = Object.keys(TOGGLE_PARAMS) as ToggleKey[];

const CONTENT_PARAMS = ['e', 'e10', 't', 'm'] as const;
/** In the order of MONETIZATION_TIERS. */
const TIER_PARAMS = ['free', 'premium', 'ads', 'light', 'hybrid', 'heavy'] as const;

/** URLs are user input: anything unrecognised falls back to the default instead of breaking. */
export function parseState(params: URLSearchParams): ExplorerState {
  const oneOf = <T extends string>(key: string, allowed: readonly { id: T }[], fallback: T): T =>
    allowed.find((a) => a.id === params.get(key))?.id ?? fallback;
  const manyOf = <T extends string>(key: string, allowed: readonly { id: T }[]): T[] => {
    const wanted = new Set((params.get(key) ?? '').toLowerCase().split(','));
    return allowed.filter((a) => wanted.has(a.id.toLowerCase())).map((a) => a.id);
  };
  const num = (key: string, min: number, max: number): number | null => {
    const raw = params.get(key);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  };
  const step = (key: string) => {
    const n = num(key, 0, 1e9);
    return n !== null && (INSTALL_STEPS as readonly number[]).includes(n) ? n : null;
  };

  let ratingMin = num('rmin', 1, 5) ?? 1;
  let ratingMax = num('rmax', 1, 5) ?? 5;
  if (ratingMin > ratingMax) [ratingMin, ratingMax] = [ratingMax, ratingMin];
  let installsMin = step('imin');
  let installsMax = step('imax');
  if (installsMin !== null && installsMax !== null && installsMin > installsMax)
    [installsMin, installsMax] = [installsMax, installsMin];
  const priceType = oneOf('price', PRICE_TYPES, 'all');

  const filters: Filters = {
    ...DEFAULT_FILTERS,
    q: (params.get('q') ?? '').slice(0, 100),
    developer: (params.get('dev') ?? '').slice(0, 100),
    genres: manyOf('genre', GENRES),
    ratingMin,
    ratingMax,
    ratingTiers: manyOf('rc', RATING_TIERS),
    installsMin,
    installsMax,
    priceType,
    maxPrice: priceType === 'paid' ? num('pmax', 0, 1e9) : null,
    released: oneOf('rel', RELEASED, 'any'),
    updated: oneOf('upd', UPDATED, 'any'),
    sizes: manyOf('size', SIZE_TIERS),
    maxSize: num('smax', 1, 100_000),
    contentRatings: manyOf('cr', CONTENT_PARAMS.map((id) => ({ id }))).map(
      (id) => CONTENT_RATINGS[CONTENT_PARAMS.indexOf(id)]!,
    ),
    style: STYLES.find((s) => s.toLowerCase() === params.get('style')?.toLowerCase()) ?? '',
    gain: oneOf('gain', GAINS, 'any'),
    surge: oneOf('surge', SURGES, 'any'),
    tiers: manyOf('tier', TIER_PARAMS.map((id) => ({ id }))).map((id) => MONETIZATION_TIERS[TIER_PARAMS.indexOf(id)]!),
  };
  for (const key of TOGGLE_KEYS) filters[key] = params.get(TOGGLE_PARAMS[key]) === '1';

  return {
    filters,
    sort: oneOf('sort', SORTS, 'relevance'),
    view: params.get('view') === 'table' ? 'table' : 'grid',
  };
}

/** Only non-default values are written, so a clean explorer has a clean URL. */
export function serializeState({ filters: f, sort, view }: ExplorerState): string {
  const pairs: [string, string][] = [];
  const add = (key: string, value: string | number | null, skip: string | number | null = '') => {
    if (value !== skip && value !== null && value !== '') pairs.push([key, String(value)]);
  };
  add('q', f.q);
  add('dev', f.developer);
  add('genre', f.genres.join(',').toLowerCase());
  add('rmin', f.ratingMin, 1);
  add('rmax', f.ratingMax, 5);
  add('rc', f.ratingTiers.join(','));
  add('imin', f.installsMin);
  add('imax', f.installsMax);
  add('price', f.priceType, 'all');
  if (f.priceType === 'paid') add('pmax', f.maxPrice);
  for (const key of TOGGLE_KEYS) if (f[key]) add(TOGGLE_PARAMS[key], '1');
  add('rel', f.released, 'any');
  add('upd', f.updated, 'any');
  add('size', f.sizes.join(','));
  add('smax', f.maxSize);
  add('cr', f.contentRatings.map((c) => CONTENT_PARAMS[CONTENT_RATINGS.indexOf(c)]!).join(','));
  add('style', f.style.toLowerCase());
  add('gain', f.gain, 'any');
  add('surge', f.surge, 'any');
  add('tier', f.tiers.map((t) => TIER_PARAMS[MONETIZATION_TIERS.indexOf(t)]!).join(','));
  add('sort', sort, 'relevance');
  add('view', view, 'grid');
  // Commas are legal in a query string, and far easier to read unescaped.
  return pairs.map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%2C/g, ',')}`).join('&');
}
