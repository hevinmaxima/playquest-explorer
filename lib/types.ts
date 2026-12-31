import type { Insight } from './insights.ts';
import type { Voice } from './voice.ts';

/** Core data contract. Every adapter (mock, live, third-party) must produce these shapes. */

export const GENRES = [
  { id: 'ACTION', label: 'Action' },
  { id: 'ADVENTURE', label: 'Adventure' },
  { id: 'ARCADE', label: 'Arcade' },
  { id: 'BOARD', label: 'Board' },
  { id: 'CARD', label: 'Card' },
  { id: 'CASINO', label: 'Casino' },
  { id: 'CASUAL', label: 'Casual' },
  { id: 'EDUCATIONAL', label: 'Educational' },
  { id: 'MUSIC', label: 'Music' },
  { id: 'PUZZLE', label: 'Puzzle' },
  { id: 'RACING', label: 'Racing' },
  { id: 'ROLE_PLAYING', label: 'Role Playing (RPG)' },
  { id: 'SIMULATION', label: 'Simulation' },
  { id: 'SPORTS', label: 'Sports' },
  { id: 'STRATEGY', label: 'Strategy' },
  { id: 'TRIVIA', label: 'Trivia' },
  { id: 'WORD', label: 'Word' },
] as const;

export type Genre = (typeof GENRES)[number]['id'];

export const CONTENT_RATINGS = ['Everyone', 'Everyone 10+', 'Teen', 'Mature 17+'] as const;
export type ContentRating = (typeof CONTENT_RATINGS)[number] | 'Unrated';

/** Ordered from the friendliest to the most demanding way of making money. */
export const MONETIZATION_TIERS = [
  'Completely Free',
  'Premium One-Time',
  'Ad-Supported Free',
  'Free with Light IAP',
  'Hybrid (Ads + IAP)',
  'Heavy Live-Ops / High IAP Ceiling',
] as const;
export type MonetizationTier = (typeof MONETIZATION_TIERS)[number];

export type { Insight };

/** What was measured on one day. */
export interface HistoryPoint {
  /** YYYY-MM-DD */
  date: string;
  installs: number;
  ratings: number;
  rating: number | null;
  /** Best position in any chart of its genre, 1 being the top. Null when it was in none. */
  rank: number | null;
}

/** How fast a game is moving. See lib/growth.ts for how each number is worked out. */
export interface Growth {
  /**
   * tracked: measured by the daily snapshots. demo: simulated, so that the features can be tried
   * without any history. none: only one measurement exists, so there is nothing to compare.
   */
  growthSource: 'tracked' | 'demo' | 'none';
  /** Date of the latest measurement behind these numbers. */
  growthAsOf: string | null;
  /** Google's exact download counter, or null when it was not read yet. */
  realInstalls: number | null;
  /** The counter itself is simulated too, because the store page was not read yet. */
  demoInstalls: boolean;
  /** Days between the two measurements being compared: 0 on the first day, 7 at most. */
  growthWindowDays: number;
  /** New downloads in 7 days. Projected from the pace so far while fewer than 7 days are known. */
  installsGained7d: number;
  installsPerDayAvg: number;
  /** Percent, e.g. 68.4. */
  growthRate7d: number;
  ratingsGained7d: number;
  /** Places climbed in the chart. Negative when it fell, null when it was not in a chart. */
  rankChange7d: number | null;
  daysSinceRelease: number | null;
  /** Downloads per day since release. Needs no history, so it works on day 1. */
  launchVelocity: number | null;
  isBreakout: boolean;
  /** This week's downloads compared to the week before: 2 means twice as many. Null while unknown. */
  acceleration: number | null;
  /** Best position in any chart of its genre. Null when it was in none that we read. */
  chartRank: number | null;
}

/** Everything the explorer needs to list, filter and sort a game. */
export interface Game extends Growth {
  appId: string;
  title: string;
  summary: string;
  developer: string;
  icon: string;
  genre: Genre;
  tags: string[];

  /** 1.0-5.0, or null when the game does not have enough ratings yet. */
  rating: number | null;
  ratingCount: number;
  /** Percent of ratings with a single star. Null when the page did not say, or was read by an older version. */
  oneStarPct: number | null;

  /** Lower bound of Google's install milestone, e.g. 1_000_000 for "1M+". */
  installs: number;

  price: number;
  /** Regular price while a sale is running, otherwise null. */
  originalPrice: number | null;
  currency: string;
  hasAds: boolean;
  hasIap: boolean;
  /** Per-item price range as shown by Google, e.g. "$0.99 – $49.99". */
  iapRange: string | null;
  playPass: boolean;

  offline: boolean;
  multiplayer: boolean;
  controller: boolean;
  editorsChoice: boolean;

  /** ISO dates (YYYY-MM-DD). */
  released: string | null;
  updated: string | null;

  /** Approximate. Google's public pages no longer list a size, so this may be null. */
  sizeMb: number | null;
  contentRating: ContentRating;

  /**
   * Set while only the basic facts from a published list are known: the date of that list. Icon,
   * tags, features and age rating are then still missing. Null once the store page was read.
   */
  listedOn: string | null;

  monetizationTier: MonetizationTier;
  /** Core mechanics, e.g. "Roguelike", "Turn-Based", "Offline". */
  gameplayDNA: string[];
  /** Up to 30 daily points, oldest first. Only sent along when a game is opened. */
  installHistory?: HistoryPoint[];
  /** What its newest reviews add up to. Read by the daily job, about once a week. */
  voice?: Voice | null;
  /** Conclusions with their reasons, see lib/insights.ts. Worked out when a game is shown. */
  insights?: Insight[];
}

/** Star value -> number of ratings. */
export type RatingHistogram = Record<1 | 2 | 3 | 4 | 5, number>;

/** One line of a data safety declaration, e.g. "Approximate location" of type "Location". */
export interface SafetyItem {
  type: string;
  data: string;
  purpose: string;
  optional: boolean;
}

export interface DataSafety {
  /** Kinds of data, e.g. "Personal info", "Location". */
  collected: string[];
  shared: string[];
  practices: string[];
  /** The full declaration. Missing in the bundled details. */
  collectedItems?: SafetyItem[];
  sharedItems?: SafetyItem[];
}

/** What recent reviews talk about. Labels and rules are in lib/behavior.ts. */
export const SIGNALS = ['forcedAds', 'payToWin', 'crashes', 'battery', 'f2pFriendly', 'offlineFriendly'] as const;
export type Signal = (typeof SIGNALS)[number];

export interface Review {
  id: string;
  author: string;
  date: string;
  score: number;
  text: string;
  helpful: number;
  /** The studio's public answer. */
  reply?: { text: string; date: string | null } | null;
  signals?: Signal[];
}

/** The heavier fields, only fetched when a game is opened. */
export interface GameDetail extends Game {
  description: string;
  screenshots: string[];
  /** YouTube video id. */
  trailerId: string | null;
  trailerImage: string | null;
  histogram: RatingHistogram | null;
  version: string | null;
  minAndroid: string | null;
  changelog: string | null;
  contentRatingReason: string | null;
  dataSafety: DataSafety | null;
  /** Google's id for the studio, which finds its other games. Missing in the bundled details. */
  developerId?: string | null;
  developerWebsite: string | null;
  privacyPolicy: string | null;
  reviews: Review[];
}

/** A game as shown in a store list. The other facts are only there when our own data has them. */
export type RelatedGame = Pick<Game, 'appId' | 'title' | 'developer' | 'icon' | 'rating' | 'price' | 'currency'> &
  Partial<Game>;

export interface SentimentAnalysis {
  /** Newest reviews that were read, 60 at most. */
  sampleSize: number;
  recentAverageScore: number | null;
  /** Recent average minus the all-time rating. */
  scoreDrift: number | null;
  developerReplyRatePct: number | null;
  /** Percent of the sample that mentions each topic. */
  behaviorFlags: Record<Signal, number>;
}

export interface PermissionGroup {
  id: string;
  label: string;
  /** What this kind of access allows, in plain English. */
  explanation: string;
  permissions: string[];
}

/** Read only when a game is opened, never in bulk. */
export interface DeepBehavior {
  /** demo: Google Play was out of reach, so the percentages are simulated. */
  source: 'live' | 'demo';
  /** Some of the look-ups failed; those parts are null or empty. */
  partial: boolean;
  fetchedAt: string;
  sentiment: SentimentAnalysis | null;
  reviews: Review[];
  privacy: {
    dataShared: SafetyItem[];
    dataCollected: SafetyItem[];
    securityPractices: string[];
    privacyPolicyUrl: string | null;
    /** False when the developer's declaration could not be read. */
    declared: boolean;
    permissions: PermissionGroup[] | null;
  };
  /** Google Play's own "similar games". */
  sameGameplay: RelatedGame[];
  sameDeveloper: RelatedGame[];
}

/** Suggestions worked out from our own catalog. */
export interface RelatedGames {
  gameplay: Game[];
  ecosystem: Game[];
  fairer: Game[];
  studio: Game[];
}

/** Where the catalog comes from and how fresh it is, for the badge in the header. */
export interface CatalogStatus {
  /** seed: bundled games with demo growth. library: this computer's own. daily: the scheduled snapshots. charts: top charts. */
  kind: 'seed' | 'library' | 'daily' | 'charts';
  updatedAt: string | null;
  games: number;
  country: string;
}

export type DataMode = 'mock' | 'live' | 'charts';
