import { DEFAULT_FILTERS, type Filters } from './filters.ts';

export interface Preset {
  id: string;
  label: string;
  description: string;
  patch: Partial<Filters>;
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
