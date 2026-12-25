import { CURATION } from '../data/curation.ts';
import {
  GENRES,
  type ContentRating,
  type DataSafety,
  type Game,
  type GameDetail,
  type Genre,
  type RatingHistogram,
  type Review,
} from './types.ts';

/** The subset of google-play-scraper's `app()` result we rely on. */
export interface RawApp {
  appId: string;
  title: string;
  summary?: string;
  description?: string;
  developer: string;
  developerWebsite?: string;
  privacyPolicy?: string;
  icon: string;
  headerImage?: string;
  screenshots?: string[];
  video?: string;
  videoImage?: string;
  genreId?: string;
  categories?: { name: string; id: string | null }[];
  score?: number;
  ratings?: number;
  histogram?: Record<string, number>;
  minInstalls?: number;
  price?: number;
  originalPrice?: number;
  currency?: string;
  adSupported?: boolean;
  offersIAP?: boolean;
  IAPRange?: string;
  isAvailableInPlayPass?: boolean;
  contentRating?: string;
  contentRatingDescription?: string;
  released?: string;
  updated?: number;
  version?: string;
  androidVersion?: string;
  recentChanges?: string;
}

export interface RawReview {
  id: string;
  userName?: string;
  date: string;
  score: number;
  text?: string | null;
  thumbsUp?: number;
}

export interface RawDataSafety {
  collectedData?: { type: string }[];
  sharedData?: { type: string }[];
  securityPractices?: { practice: string }[];
}

const GENRE_IDS = new Set<string>(GENRES.map((g) => g.id));

export function toGenre(genreId: string | undefined): Genre | null {
  const id = genreId?.replace(/^GAME_/, '') ?? '';
  return GENRE_IDS.has(id) ? (id as Genre) : null;
}

/**
 * Each region has its own rating board (ESRB, PEGI, USK and others). Most labels contain an age,
 * which maps onto the four groups used by the filter.
 */
export function toContentRating(raw: string | undefined): ContentRating {
  if (!raw) return 'Unrated';
  if (raw.startsWith('Everyone 10')) return 'Everyone 10+';
  if (raw.startsWith('Everyone')) return 'Everyone';
  if (raw.startsWith('Teen')) return 'Teen';
  if (/^(Mature 17|Adults)/.test(raw)) return 'Mature 17+';
  const age = Number(raw.match(/\d+/)?.[0] ?? NaN);
  if (age >= 16) return 'Mature 17+';
  if (age >= 12) return 'Teen';
  if (age >= 7) return 'Everyone 10+';
  if (age >= 0 || /all ages|^general|^rated l/i.test(raw)) return 'Everyone';
  // Australia: "Mature" is advice for 15 and over, not a restriction.
  if (/^parental guidance/i.test(raw)) return 'Everyone 10+';
  if (/^mature/i.test(raw)) return 'Teen';
  return 'Unrated';
}

function toIsoDate(value: string | number | undefined): string | null {
  if (value === undefined || value === '') return null;
  // "Jun 15, 2018" parses as local midnight; read it as UTC so the day never shifts.
  const date = new Date(typeof value === 'string' ? `${value} UTC` : value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

const OFFLINE_TEXT =
  /\b(play(able|ed)?|works?|enjoy|fully|100%)\b[^.\n]{0,25}\boffline\b|\boffline (play|mode|game)|\bno (wi-?fi|internet)\b|\bwithout (wi-?fi|(an )?internet)/i;
const NOT_OFFLINE_TEXT =
  /\b(not|cannot|can't|no)\b[^.\n]{0,20}\boffline\b|\b(internet|network|online) connection (is )?(required|needed)|\brequires? (an? )?(\w+ )?(internet|network|online)/i;
const MULTIPLAYER_TAG = /multiplayer|co-?op|pvp|mmo/i;
const MULTIPLAYER_TEXT = /\b(multiplayer|co-?op|pvp)\b/i;
const NOT_MULTIPLAYER_TEXT = /\b(no|not|without|lacks?)\b[^.\n]{0,25}\b(multiplayer|co-?op)\b/i;
const CONTROLLER_TEXT =
  /\b(controller|gamepad)s?\b[^.\n]{0,40}\b(support|compatib)|\b(support|compatib)\w*[^.\n]{0,40}\b(controller|gamepad)s?\b/i;

/**
 * Google exposes offline and multiplayer only as occasional tags, and controller support not at
 * all, so these are inferred from tags and the description. Hand-checked values always win.
 */
function inferFeatures(raw: RawApp, tags: string[]) {
  const text = `${raw.summary ?? ''}\n${raw.description ?? ''}`;
  return {
    offline: tags.includes('Offline') || (OFFLINE_TEXT.test(text) && !NOT_OFFLINE_TEXT.test(text)),
    multiplayer:
      tags.some((t) => MULTIPLAYER_TAG.test(t)) ||
      (MULTIPLAYER_TEXT.test(text) && !NOT_MULTIPLAYER_TEXT.test(text)),
    controller: CONTROLLER_TEXT.test(text),
  };
}

/** Returns null for anything that is not a game in one of the supported genres. */
export function toGame(raw: RawApp): Game | null {
  const genre = toGenre(raw.genreId);
  if (!genre) return null;
  const tags = [...new Set((raw.categories ?? []).map((c) => c.name).filter(Boolean))];
  const price = raw.price ?? 0;
  const curated = CURATION[raw.appId] ?? {};
  const features = inferFeatures(raw, tags);

  return {
    appId: raw.appId,
    title: raw.title,
    summary: raw.summary ?? '',
    developer: raw.developer,
    icon: raw.icon,
    genre,
    tags,
    rating: raw.score ? Math.round(raw.score * 10) / 10 : null,
    ratingCount: raw.ratings ?? 0,
    installs: raw.minInstalls ?? 0,
    price,
    originalPrice: raw.originalPrice && raw.originalPrice > price ? raw.originalPrice : null,
    currency: raw.currency ?? 'USD',
    hasAds: raw.adSupported ?? false,
    hasIap: raw.offersIAP ?? false,
    iapRange: raw.IAPRange ? raw.IAPRange.replace(/ per item$/, '').replace(' - ', ' – ') : null,
    playPass: raw.isAvailableInPlayPass ?? false,
    offline: curated.offline ?? features.offline,
    multiplayer: curated.multiplayer ?? features.multiplayer,
    controller: curated.controller ?? features.controller,
    editorsChoice: curated.editorsChoice ?? false,
    released: toIsoDate(raw.released),
    updated: toIsoDate(raw.updated),
    sizeMb: curated.sizeMb ?? null,
    contentRating: toContentRating(raw.contentRating),
    listedOn: null,
  };
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };

/** Changelogs arrive as HTML. We render plain text only, so no markup ever reaches the DOM. */
export function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e: string) => ENTITIES[e] ?? '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function toHistogram(raw: RawApp['histogram']): RatingHistogram | null {
  if (!raw) return null;
  const h = { 1: raw[1] ?? 0, 2: raw[2] ?? 0, 3: raw[3] ?? 0, 4: raw[4] ?? 0, 5: raw[5] ?? 0 };
  return h[1] + h[2] + h[3] + h[4] + h[5] > 0 ? h : null;
}

/** Reviewers are real people, so only initials are kept. */
export function toInitials(name: string | undefined): string {
  const words = (name ?? '').match(/\p{L}[\p{L}\p{M}'’-]*/gu) ?? [];
  if (words.length === 0 || /google user/i.test(name ?? '')) return 'Google user';
  const picked = words.length === 1 ? words : [words[0]!, words[words.length - 1]!];
  return picked.map((w) => `${[...w][0]!.toLocaleUpperCase()}.`).join(' ');
}

/** Keeps a mix of opinions, so each star filter in the UI has something to show. */
export function toReviews(raw: RawReview[]): Review[] {
  const quota: Record<number, number> = { 5: 4, 4: 3, 3: 2, 2: 2, 1: 3 };
  const picked: Review[] = [];
  for (const r of raw) {
    const text = r.text?.trim();
    if (!text || !quota[r.score]) continue;
    quota[r.score]!--;
    picked.push({
      id: r.id,
      author: toInitials(r.userName),
      date: r.date.slice(0, 10),
      score: r.score,
      text,
      helpful: r.thumbsUp ?? 0,
    });
  }
  return picked;
}

function toDataSafety(raw: RawDataSafety | null): DataSafety | null {
  if (!raw) return null;
  const types = (list?: { type: string }[]) => [...new Set((list ?? []).map((d) => d.type))];
  return {
    collected: types(raw.collectedData),
    shared: types(raw.sharedData),
    practices: (raw.securityPractices ?? []).map((p) => p.practice),
  };
}

const httpUrl = (url: string | undefined) => (url && /^https?:\/\//i.test(url) ? url : null);

export function toGameDetail(
  raw: RawApp,
  reviews: RawReview[],
  safety: RawDataSafety | null,
): GameDetail | null {
  const game = toGame(raw);
  if (!game) return null;
  return {
    ...game,
    description: raw.description ?? '',
    screenshots: (raw.screenshots ?? []).slice(0, 10),
    trailerId: raw.video?.match(/embed\/([\w-]{11})/)?.[1] ?? null,
    trailerImage: raw.videoImage ?? raw.headerImage ?? null,
    histogram: toHistogram(raw.histogram),
    version: raw.version && raw.version !== 'VARY' ? raw.version : null,
    minAndroid: raw.androidVersion && raw.androidVersion !== 'VARY' ? raw.androidVersion : null,
    changelog: raw.recentChanges ? htmlToText(raw.recentChanges) : null,
    contentRatingReason: raw.contentRatingDescription ?? null,
    dataSafety: toDataSafety(safety),
    developerWebsite: httpUrl(raw.developerWebsite),
    privacyPolicy: httpUrl(raw.privacyPolicy),
    reviews: toReviews(reviews),
  };
}

const SUMMARY_KEYS = [
  'appId', 'title', 'summary', 'developer', 'icon', 'genre', 'tags', 'rating', 'ratingCount', 'installs', 'price',
  'originalPrice', 'currency', 'hasAds', 'hasIap', 'iapRange', 'playPass', 'offline', 'multiplayer', 'controller',
  'editorsChoice', 'released', 'updated', 'sizeMb', 'contentRating', 'listedOn',
] as const satisfies (keyof Game)[];
// Fails to compile when a field of Game is missing above.
type Missing = Exclude<keyof Game, (typeof SUMMARY_KEYS)[number]>;
const nothingMissing: Missing extends never ? true : Missing = true;

/** Drops the heavy detail fields, which are not kept in the library. */
export function toSummary(detail: GameDetail): Game {
  return nothingMissing && (Object.fromEntries(SUMMARY_KEYS.map((key) => [key, detail[key]])) as unknown as Game);
}
