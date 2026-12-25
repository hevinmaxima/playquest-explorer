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

/** Everything the explorer needs to list, filter and sort a game. */
export interface Game {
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
}

/** Star value -> number of ratings. */
export type RatingHistogram = Record<1 | 2 | 3 | 4 | 5, number>;

export interface DataSafety {
  /** Kinds of data, e.g. "Personal info", "Location". */
  collected: string[];
  shared: string[];
  practices: string[];
}

export interface Review {
  id: string;
  author: string;
  date: string;
  score: number;
  text: string;
  helpful: number;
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
  developerWebsite: string | null;
  privacyPolicy: string | null;
  reviews: Review[];
}

export type DataMode = 'mock' | 'live';
