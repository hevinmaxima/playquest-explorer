import type { Game } from './types.ts';

/** Same genre counts most, then shared mechanics (store tags), then rating as the tie-breaker. */
export function similarGames(target: Game, games: Game[], limit = 6): Game[] {
  const tags = new Set(target.tags);
  return games
    .filter((g) => g.appId !== target.appId)
    .map((g) => ({
      g,
      score:
        (g.genre === target.genre ? 4 : 0) + g.tags.filter((t) => tags.has(t)).length + (g.rating ?? 0) / 10,
    }))
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.g);
}
