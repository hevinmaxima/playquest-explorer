import {
  activeChips,
  filterGames,
  genreCounts,
  priceScaleOf,
  sortGames,
  suggestRelaxations,
  type FilterContext,
  type PriceScale,
  type Suggestion,
} from './filters.ts';
import { benchmarkRows, benchmarksOf, isMeasured, withInsights } from './insights.ts';
import type { Game, Genre } from './types.ts';
import type { ExplorerState } from './url-state.ts';

export const PAGE_SIZE = 60;

/** Everything the page needs to draw one set of filters. */
export interface QueryResult {
  items: Game[];
  /** Null on follow-up pages, where nothing but `items` changes. */
  summary: QuerySummary | null;
}

export interface QuerySummary {
  total: number;
  /** How many such games the whole store is estimated to have, when a sample allows it. */
  estimate: number | null;
  /** Per genre, ignoring the genre filter itself. */
  counts: Record<Genre, number>;
  prices: PriceScale;
  /** Number of games in the library, and how many of them have a known size. */
  librarySize: number;
  knownSizes: number;
  /** How many had their growth measured in the past week, and can be judged. */
  measured: number;
  /** What the dates are measured from. */
  asOf: string;
  suggestions: Suggestion[];
  /** False while the source is still loading its first full set. */
  complete: boolean;
  /** Whether searching can also bring in games from the rest of the store. */
  searchesStore: boolean;
}

/** In-memory version, used by adapters that hold a few thousand games. */
export function queryGames(
  games: Game[],
  { filters, sort }: ExplorerState,
  given: FilterContext,
  offset: number,
  source: Pick<QuerySummary, 'complete' | 'searchesStore'>,
): QueryResult {
  const context = { ...given, benchmarks: benchmarksOf(benchmarkRows(games, given.asOf)) };
  const matches = filterGames(games, filters, context);
  const items = sortGames(matches, sort, filters.q, context.asOf)
    .slice(offset, offset + PAGE_SIZE)
    .map((g) => withInsights(g, context));
  if (offset > 0) return { items, summary: null };
  const paid = games.filter((g) => g.price > 0);
  const prices = priceScaleOf(
    paid.map((g) => g.price).sort((a, b) => a - b),
    paid[0]?.currency,
  );
  return {
    items,
    summary: {
      total: matches.length,
      estimate: null,
      counts: genreCounts(games, filters, context),
      prices,
      librarySize: games.length,
      knownSizes: games.filter((g) => g.sizeMb !== null).length,
      measured: games.filter((g) => isMeasured(g, context.asOf)).length,
      asOf: context.asOf,
      suggestions:
        matches.length === 0 && activeChips(filters).length > 0
          ? suggestRelaxations(filters, prices.currency, (f) => {
              const found = filterGames(games, f, context);
              return { count: found.length, bestRating: Math.max(0, ...found.map((g) => g.rating ?? 0)) };
            })
          : [],
      ...source,
    },
  };
}
