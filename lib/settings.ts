import type { CollectorStatus } from './library/collector.ts';
import type { ImportProgress } from './library/import.ts';
import type { CatalogStatus } from './types.ts';

/** Everything the user can change from the page. */
export const COUNTRIES = [
  { id: 'au', label: 'Australia' },
  { id: 'br', label: 'Brazil' },
  { id: 'ca', label: 'Canada' },
  { id: 'fr', label: 'France' },
  { id: 'de', label: 'Germany' },
  { id: 'in', label: 'India' },
  { id: 'id', label: 'Indonesia' },
  { id: 'jp', label: 'Japan' },
  { id: 'mx', label: 'Mexico' },
  { id: 'pl', label: 'Poland' },
  { id: 'sg', label: 'Singapore' },
  { id: 'za', label: 'South Africa' },
  { id: 'kr', label: 'South Korea' },
  { id: 'tr', label: 'Türkiye' },
  { id: 'ae', label: 'United Arab Emirates' },
  { id: 'gb', label: 'United Kingdom' },
  { id: 'us', label: 'United States' },
] as const;

/** Pages read at the same time. */
export const SPEEDS = [
  { id: 'gentle', label: 'Gentle', parallel: 3 },
  { id: 'normal', label: 'Normal', parallel: 8 },
  { id: 'fast', label: 'Fast', parallel: 14 },
] as const;
export type Speed = (typeof SPEEDS)[number]['id'];

/** How much collecting may download in a day, in gigabytes. */
export const DAILY_LIMITS = [
  { id: 2, label: '2 GB' },
  { id: 5, label: '5 GB' },
  { id: 10, label: '10 GB' },
  { id: 0, label: 'No limit' },
] as const;
export type DailyLimit = (typeof DAILY_LIMITS)[number]['id'];
export const GB = 1e9;

export interface Settings {
  /** Two-letter store country. */
  country: string;
  /** Whether the collector should be running. Survives a restart, so collecting carries on. */
  collecting: boolean;
  speed: Speed;
  /** 0 means no limit. */
  dailyGb: DailyLimit;
}

export interface ListStatus {
  /** Finished passes. New apps can be told apart from the second one on. */
  completed: number;
  /** When the next pass is due; null while one is under way or none was ever finished. */
  nextAt: number | null;
  /** Files read in the present pass. */
  read: number;
  of: number;
  restarts: number;
  /** New apps found so far. */
  found: number;
  /** The present pass may go beyond the daily limit. */
  free: boolean;
}

export interface AppStatus {
  /** False when hosted for other people; settings and collecting are then unavailable. */
  editable: boolean;
  settings: Settings;
  catalog: CatalogStatus;
  librarySize: number;
  /** How many of those are only known from a list so far. */
  listedSize: number;
  /** Estimated number of games on Google Play in this country. */
  storeSize: number;
  asOf: string;
  collector: (CollectorStatus & { running: boolean }) | null;
  /** What collecting downloaded today, in bytes. */
  usedToday: number;
  /** Progress through Google's full list, which is how new apps are found. Null without a library. */
  list: ListStatus | null;
  /** Set when the collector stopped by itself because of a problem. */
  collectorFailed: boolean;
  /** The latest list that was imported, or is being imported. */
  listImport: (ImportProgress & { running: boolean }) | null;
}

/** Measured in December 2026 from a random sample of 1,100 store pages. */
export const GAMES_IN_STORE = 540_000;
/** What one pass through Google's full list downloads: about 90,000 files of 210 KB. */
export const LIST_GB = 19;

/** Keeps only recognised values, so neither a request nor an edited file can cause trouble. */
export function cleanSettings(input: unknown): Partial<Settings> {
  if (typeof input !== 'object' || input === null) return {};
  const raw = input as Record<string, unknown>;
  const clean: Partial<Settings> = {};
  if (typeof raw.country === 'string' && /^[a-z]{2}$/.test(raw.country)) clean.country = raw.country;
  if (typeof raw.collecting === 'boolean') clean.collecting = raw.collecting;
  const speed = SPEEDS.find((s) => s.id === raw.speed);
  if (speed) clean.speed = speed.id;
  const limit = DAILY_LIMITS.find((l) => l.id === raw.dailyGb);
  if (limit) clean.dailyGb = limit.id;
  return clean;
}
