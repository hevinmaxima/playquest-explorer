/** The chain of games opened from one another, and where in it the user is. */
export interface Trail {
  games: { appId: string; title: string }[];
  at: number;
}

export interface Crumb {
  appId: string;
  title: string;
}

const MAX = 30;
export const NO_TRAIL: Trail = { games: [], at: 0 };

/** One game led to another. Anything after the current game is dropped, as in the browser's history. */
export function extend(trail: Trail, from: Crumb, to: string): Trail {
  const before = trail.games[trail.at]?.appId === from.appId ? trail.games.slice(0, trail.at) : [];
  const games = [...before, from, { appId: to, title: '' }].slice(-MAX);
  return { games, at: games.length - 1 };
}

/** Follows the browser's Back and Forward buttons, one step at a time. */
export function follow(trail: Trail, appId: string): Trail {
  const { games, at } = trail;
  for (const next of [at, at - 1, at + 1]) if (games[next]?.appId === appId) return next === at ? trail : { games, at: next };
  return { games: [{ appId, title: '' }], at: 0 };
}

export const previousOf = ({ games, at }: Trail): Crumb | null => games[at - 1] ?? null;

export function parseTrail(text: string | null): Trail {
  try {
    const value = JSON.parse(text ?? '') as Trail;
    const valid = Array.isArray(value.games) && value.games.every((g) => typeof g?.appId === 'string' && typeof g.title === 'string');
    return valid && Number.isInteger(value.at) ? value : NO_TRAIL;
  } catch {
    return NO_TRAIL;
  }
}
