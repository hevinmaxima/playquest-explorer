import { dnaOverlap } from './dna.ts';
import { weightedRating } from './filters.ts';
import { ceilingInDollars } from './monetization.ts';
import type { Game, RelatedGames } from './types.ts';

const LIMIT = 12;

function best(games: Game[], score: (g: Game) => number, minimum: number, limit: number) {
  return games
    .map((g) => ({ g, score: score(g) }))
    .filter((x) => x.score >= minimum)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.g);
}

/** Same genre counts most, then shared mechanics and store tags, then rating as the tie-breaker. */
export function similarGames(target: Game, games: Game[], limit = 6): Game[] {
  const tags = new Set(target.tags);
  return best(
    games.filter((g) => g.appId !== target.appId),
    (g) =>
      (g.genre === target.genre ? 4 : 0) + dnaOverlap(target, g) + g.tags.filter((t) => tags.has(t)).length + (g.rating ?? 0) / 10,
    2,
    limit,
  );
}

/** Same genre, and earns money and is played the same way. */
export function ecosystemGames(target: Game, games: Game[], limit = LIMIT): Game[] {
  return best(
    games.filter((g) => g.appId !== target.appId && g.genre === target.genre),
    (g) =>
      (g.monetizationTier === target.monetizationTier ? 3 : 0) +
      (g.offline === target.offline ? 1 : 0) +
      (g.multiplayer === target.multiplayer ? 1 : 0) +
      (g.playPass && target.playPass ? 2 : 0) +
      weightedRating(g) / 10,
    3,
    limit,
  );
}

/** Fewer ratings than this say too little to call a game better. */
const ENOUGH_RATINGS = 100;

/**
 * Same genre and rated higher, with no ads or a lower ceiling for purchases. Neither of the two may
 * be worse than in the game being compared, or "fairer" would be the wrong word.
 */
export function fairerGames(target: Game, games: Game[], limit = LIMIT): Game[] {
  // Purchases without a listed price could cost anything.
  const ceiling = (g: Game) => ceilingInDollars(g) ?? Infinity;
  const limitOf = ceiling(target);
  return best(
    games.filter(
      (g) =>
        g.appId !== target.appId &&
        g.genre === target.genre &&
        g.ratingCount >= ENOUGH_RATINGS &&
        (g.rating ?? 0) > (target.rating ?? 4) &&
        (!g.hasAds || target.hasAds) &&
        ceiling(g) <= limitOf &&
        (!g.hasAds || ceiling(g) < limitOf),
    ),
    (g) => dnaOverlap(target, g) / 2 + weightedRating(g) * 2 + (g.hasAds ? 0 : 0.5) + (g.hasIap ? 0 : 0.5),
    0,
    limit,
  );
}

export const relatedGames = (target: Game, sameGenre: Game[], studio: Game[]): RelatedGames => ({
  gameplay: similarGames(target, sameGenre, LIMIT),
  ecosystem: ecosystemGames(target, sameGenre),
  fairer: fairerGames(target, sameGenre),
  studio: studio.filter((g) => g.appId !== target.appId),
});
