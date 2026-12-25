import { growthOf, HISTORY_DAYS } from './growth.ts';
import type { Game, HistoryPoint } from './types.ts';

/**
 * Simulated growth for the games that ship with the app, so every growth feature can be tried before
 * any snapshot exists. Always marked with growthSource "demo", which the page shows as such.
 * The same game always gets the same numbers.
 */
const DAY = 86_400_000;

export function seededRandom(text: string) {
  let seed = 2166136261;
  for (let i = 0; i < text.length; i++) seed = Math.imul(seed ^ text.charCodeAt(i), 16777619);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Somewhere between this milestone and the next one. */
function guessInstalls(g: Game, random: () => number) {
  if (g.installs === 0) return 0;
  const next = String(g.installs).startsWith('5') ? 2 : 5;
  return Math.floor(g.installs * (1 + random() ** 2 * (next - 1) * 0.9));
}

function weeklyRate(g: Game, random: () => number) {
  const luck = random();
  const size = random();
  if (g.installs >= 1e8) return 0.0005 + size ** 3 * 0.02;
  if (luck < 0.03) return 0.25 + size * (g.installs >= 1e7 ? 0.1 : 1.15);
  if (luck < 0.15) return 0.03 + size * 0.12;
  return 0.0005 + size ** 2 * 0.02;
}

export function demoHistory(g: Game, asOf: string): HistoryPoint[] {
  const random = seededRandom(g.appId);
  const installs = guessInstalls(g, random);
  const real = g.realInstalls ?? installs;
  const rate = weeklyRate(g, random);
  const end = Date.parse(asOf.slice(0, 10));
  const age = g.released ? Math.max(0, Math.round((end - Date.parse(g.released)) / DAY)) : Infinity;
  const days = Math.min(HISTORY_DAYS, age + 1);

  const counts = [real];
  if (age < HISTORY_DAYS) {
    // A launch: everything was downloaded within the history itself.
    const curve = 0.9 + random() * 0.9;
    for (let back = 1; back < days; back++) counts.unshift(Math.floor(real * ((days - back) / days) ** curve));
  } else {
    const noise = Array.from({ length: 7 }, () => 0.6 + random() * 0.8);
    const total = noise.reduce((a, b) => a + b);
    const gained = real - real / (1 + rate);
    for (let back = 1; back < days; back++) {
      const step = back <= 7 ? (gained * noise[back - 1]!) / total : ((counts[0]! * rate * 0.3) / 7) * (0.6 + random() * 0.8);
      counts.unshift(Math.max(0, Math.round(counts[0]! - step)));
    }
  }

  const charted = random() < (g.installs >= 1e6 ? 0.5 : 0.15);
  const climb = Math.round((random() - 0.4) * 30 + Math.min(rate, 1) * 60);
  let rank = 1 + Math.floor(random() * 180);
  let rating = g.rating;
  const points: HistoryPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const back = days - 1 - i;
    points.unshift({
      date: new Date(end - back * DAY).toISOString().slice(0, 10),
      installs: counts[i]!,
      ratings: real > 0 ? Math.round((g.ratingCount * counts[i]!) / real) : g.ratingCount,
      rating,
      rank: charted ? rank : null,
    });
    rank = Math.min(200, Math.max(1, Math.round(rank + climb / 7 + (random() - 0.5) * 3)));
    if (rating !== null && random() < 0.15) rating = Math.round(Math.min(5, Math.max(1, rating + (random() < 0.5 ? 0.1 : -0.1))) * 10) / 10;
  }
  return points;
}

export const withDemoGrowth = (g: Game, asOf: string): Game => ({
  ...g,
  ...growthOf(demoHistory(g, asOf), g.released, 'demo'),
  demoInstalls: g.realInstalls === null || g.demoInstalls,
});
