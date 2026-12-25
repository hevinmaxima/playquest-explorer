/**
 * Guesses from an app id whether it is a game ("com.studio.zombiepuzzle" probably is,
 * "com.citybank.mobile" probably not). The sitemap mixes both, and only one in eight is a game, so
 * trying the likely ones first saves most of the download. A guess only decides the order; nothing
 * is skipped because of it.
 *
 * This is a naive Bayes classifier over words and four-letter pieces of the id.
 */
export function features(appId: string): string[] {
  const words = appId
    .replace(/([a-z])([A-Z])/g, '$1.$2')
    .toLowerCase()
    .split(/[._\d]+/)
    .filter((w) => w.length > 1);
  const pieces = words.flatMap((w) => Array.from({ length: Math.max(0, w.length - 3) }, (_, i) => `~${w.slice(i, i + 4)}`));
  return [...new Set([...words, ...pieces])];
}

export type Guess = (appId: string) => number;

/** Share of games among all apps in the store. */
const BASE_RATE = 0.12;

export function train(games: string[], others: string[]): Guess {
  if (games.length < 100 || others.length < 100) return () => BASE_RATE;
  const count = (ids: string[]) => {
    const counts = new Map<string, number>();
    for (const id of ids) for (const f of features(id)) counts.set(f, (counts.get(f) ?? 0) + 1);
    return counts;
  };
  const g = count(games);
  const o = count(others);
  const prior = Math.log(BASE_RATE / (1 - BASE_RATE));
  return (appId) => {
    let score = 0;
    let used = 0;
    for (const f of features(appId)) {
      const inGames = g.get(f) ?? 0;
      const inOthers = o.get(f) ?? 0;
      if (inGames + inOthers < 3) continue;
      score += Math.log((inGames + 0.5) / (games.length + 1)) - Math.log((inOthers + 0.5) / (others.length + 1));
      used++;
    }
    // The pieces overlap heavily, so the evidence is damped rather than simply added up.
    return 1 / (1 + Math.exp(-(prior + score / Math.sqrt(Math.max(1, used)))));
  };
}
