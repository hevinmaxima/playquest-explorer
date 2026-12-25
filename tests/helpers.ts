import type { FilterContext } from '@/lib/filters';
import type { Game } from '@/lib/types';

export const ctx: FilterContext = { asOf: '2026-12-25T00:00:00Z', saved: new Set() };

let n = 0;
export const game = (over: Partial<Game> = {}): Game => ({
  appId: `com.test.g${n++}`,
  title: 'Test Game',
  summary: '',
  developer: 'Dev',
  icon: '',
  genre: 'PUZZLE',
  tags: [],
  rating: 4.5,
  ratingCount: 5000,
  installs: 1e6,
  price: 0,
  originalPrice: null,
  currency: 'USD',
  hasAds: false,
  hasIap: false,
  iapRange: null,
  playPass: false,
  offline: false,
  multiplayer: false,
  controller: false,
  editorsChoice: false,
  released: '2025-01-01',
  updated: '2026-12-01',
  sizeMb: 100,
  contentRating: 'Everyone',
  listedOn: null,
  ...over,
});
