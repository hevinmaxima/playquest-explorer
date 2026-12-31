import type { MarketAnswer, MarketBy } from '../market.ts';
import type { QueryResult } from '../query.ts';
import type { Radar, RadarQuery } from '../radar.ts';
import type { CatalogStatus, DataMode, DeepBehavior, Game, GameDetail, RelatedGames } from '../types.ts';
import type { ExplorerState } from '../url-state.ts';

/** Implement this to plug in another data source. Nothing in the UI depends on which one is used. */
export interface GameDataAdapter {
  mode: DataMode;
  /** One page of results; the first page also carries totals, counts and suggestions. */
  query(state: ExplorerState, saved: string[], offset: number): Promise<QueryResult>;
  /** Every match, for exports. */
  all(state: ExplorerState, saved: string[]): Promise<Iterable<Game>>;
  /** Looks beyond the games already known and adds what it finds. Resolves to how many were new. */
  search(query: string): Promise<number>;
  /** Resolves to null when the game does not exist. */
  getGame(appId: string): Promise<GameDetail | null>;
  /** Suggestions from our own catalog. */
  getRelated(appId: string): Promise<RelatedGames>;
  /** Recent reviews, permissions and store recommendations. Only called when a game is opened. */
  inspect(appId: string): Promise<DeepBehavior | null>;
  /** New games, the ones that take off first. */
  radar(query: RadarQuery): Promise<Radar>;
  /** How genres or game styles compare. */
  market(by: MarketBy): Promise<MarketAnswer>;
  status(): Promise<CatalogStatus>;
}
