import type { QueryResult } from '../query.ts';
import type { DataMode, Game, GameDetail } from '../types.ts';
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
  getSimilar(appId: string): Promise<Game[]>;
}
