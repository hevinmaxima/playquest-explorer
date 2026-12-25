import type { GameDataAdapter } from './types';

/** Picks the data source. DATA_MODE=live in .env.local reads the current charts instead of the library. */
export async function getAdapter(): Promise<GameDataAdapter> {
  return process.env.DATA_MODE === 'live'
    ? (await import('./live')).liveAdapter
    : (await import('./library')).libraryAdapter;
}

export const isValidAppId = (id: string) => id.length <= 150 && /^[a-z]\w*(\.\w+)+$/i.test(id);
