import type { GameDataAdapter } from './types';

/** Picks the data source with DATA_MODE in .env.local, see .env.example. */
export async function getAdapter(): Promise<GameDataAdapter> {
  if (process.env.DATA_MODE === 'live') return (await import('./daily')).dailyAdapter;
  if (process.env.DATA_MODE === 'charts') return (await import('./charts')).chartsAdapter;
  return (await import('./library')).libraryAdapter;
}

/** Only the library can collect, import lists and change country from the page. */
export const usesLibrary = () => process.env.DATA_MODE !== 'live' && process.env.DATA_MODE !== 'charts';

export const isValidAppId = (id: string) => id.length <= 150 && /^[a-z]\w*(\.\w+)+$/i.test(id);
