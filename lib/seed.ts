import { withDemoGrowth } from './demo.ts';
import { completeGame, type GameFacts } from './growth.ts';
import type { Game } from './types.ts';

export interface SeedFile {
  asOf: string;
  games: (GameFacts & Partial<Game>)[];
}

/** The bundled games with everything the file leaves out: tiers, gameplay tags and demo growth. */
export const seedGames = ({ asOf, games }: SeedFile): Game[] =>
  games.map((g) => withDemoGrowth(completeGame(g, g.realInstalls ?? null, asOf), asOf));
