import { fetchChart, type PlayLocale } from './gplay.ts';
import { mapPool } from './pool.ts';
import { GENRES } from './types.ts';

/** How many listings to read at once. Fast enough to be useful, gentle enough not to be blocked. */
export const CONCURRENCY = 10;

/** Charts are short for paid games, so the paid charts of a few more countries are added. */
const PAID_CHART_COUNTRIES = ['us', 'gb', 'ca', 'au', 'de', 'in'];

/**
 * App ids from every genre's Top Free, Top Grossing and Top Paid charts. The charts are
 * interleaved by rank, so the first few hundred ids already cover every genre.
 */
export async function discoverIds(
  locale: PlayLocale,
  chartSize: number,
  morePaid = false,
  concurrency = CONCURRENCY,
): Promise<string[]> {
  const paidCountries = [...new Set([locale.country, ...(morePaid ? PAID_CHART_COUNTRIES : [])])];
  const charts = GENRES.flatMap((g) => {
    const category = `GAME_${g.id}`;
    return [
      { category, collection: 'TOP_FREE' as const, country: locale.country },
      { category, collection: 'GROSSING' as const, country: locale.country },
      ...paidCountries.map((country) => ({ category, collection: 'TOP_PAID' as const, country })),
    ];
  });
  // Small countries have no chart for some genres; those simply contribute nothing.
  const lists = await mapPool(charts, concurrency, ({ country, ...chart }) =>
    fetchChart({ ...chart, num: chartSize }, { ...locale, country }),
  );
  const ids = new Set<string>();
  for (let rank = 0; rank < chartSize; rank++) {
    for (const list of lists) {
      const id = list?.[rank];
      if (id) ids.add(id);
    }
  }
  return [...ids];
}
