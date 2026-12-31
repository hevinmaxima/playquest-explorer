import { DEFAULT_FILTERS, type Filters, type SortId } from './filters.ts';

export interface Preset {
  id: string;
  label: string;
  description: string;
  patch: Partial<Filters>;
  /** Also changes the order, when the point of the preset is a ranking. */
  sort?: SortId;
}

export const PRESETS: Preset[] = [
  {
    id: 'published',
    label: 'Recently Published',
    description: 'First released within the last 30 days.',
    patch: { released: '30d' },
  },
  {
    id: 'updated',
    label: 'Recently Updated',
    description: 'Updated by the developer within the last 30 days.',
    patch: { updated: '30d' },
  },
  {
    id: 'popular',
    label: '10K+ Downloads',
    description: 'Every game with at least 10,000 downloads.',
    patch: { installsMin: 1e4 },
  },
  {
    id: 'gems',
    label: 'Hidden Gems',
    description: 'Rated 4.4 or higher, 1M+ installs or fewer, and updated within the last year.',
    patch: { ratingMin: 4.4, ratingMax: 5, installsMin: null, installsMax: 1e6, updated: '1y' },
  },
  {
    id: 'pure',
    label: 'Pure Experience',
    description: 'No ads, and playable without an internet connection.',
    patch: { noAds: true, offline: true },
  },
  {
    id: 'light',
    label: 'Lightweight Picks',
    description: 'Downloads under 150 MB, rated 4.2 or higher.',
    patch: { maxSize: 150, ratingMin: 4.2, ratingMax: 5 },
  },
  {
    id: 'fresh',
    label: 'Fresh Releases',
    description: 'Released within the last 90 days.',
    patch: { released: '90d' },
  },
  {
    id: 'breakout',
    label: '🚀 Breakout Hits',
    description: 'Grew 25% or more in a week with 25K+ new downloads, or a new release with 5K+ downloads a day. Fastest growing first.',
    patch: { breakout: true },
    sort: 'growing',
  },
  {
    id: 'hype',
    label: 'Hype vs Reality',
    description: 'Many new downloads, but a weak rating or many 1-star ratings. Fastest growing first.',
    patch: { hype: true },
    sort: 'growing',
  },
  {
    id: 'unhappy',
    label: 'Unhappy Demand',
    description: 'Big games that keep growing although players rate them 3.8 or lower: a better version could win.',
    patch: { unhappy: true },
    sort: 'growing',
  },
  {
    id: 'rising',
    label: 'Rising Early',
    description: 'New games whose downloads at least doubled in a week, before they are in a chart.',
    patch: { rising: true },
    sort: 'growing',
  },
  {
    id: 'retention',
    label: 'Likely High Retention',
    description: 'Older games that still outgrow their genre and whose players are unusually engaged. An estimate.',
    patch: { retention: true },
    sort: 'growing',
  },
];

export const isPresetActive = (preset: Preset, filters: Filters) =>
  (Object.keys(preset.patch) as (keyof Filters)[]).every((key) => filters[key] === preset.patch[key]);

/** Applies the preset on top of the current filters, or removes it when already active. */
export function togglePreset(preset: Preset, filters: Filters): Partial<Filters> {
  if (!isPresetActive(preset, filters)) return preset.patch;
  return Object.fromEntries(
    Object.keys(preset.patch).map((key) => [key, DEFAULT_FILTERS[key as keyof Filters]]),
  );
}
