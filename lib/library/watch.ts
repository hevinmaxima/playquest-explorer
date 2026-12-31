import type { Game, HistoryPoint } from '../types.ts';

const DAY = 86_400_000;
/** Games are followed closely until they are this old. */
export const WATCH_DAYS = 90;
/** After a game was found. By then it has either started to grow or not. */
const FIRST_CHECKS = [7, 14, 30];
/** At this many new downloads a week, a game is read every day. */
const TAKING_OFF = 500;
const FORGOTTEN = 100;
/** Games that are read every day, at most. The fastest ones get the places. */
export const DAILY_PLACES = 5000;

/**
 * When a new game should be read again, or null when the normal refresh is enough. Most new games
 * never get going, so they are read rarely, which leaves the downloads for those that do.
 */
export function nextCheck({ game: g, history, foundAt, now }: {
  game: Pick<Game, 'released' | 'launchVelocity' | 'installs' | 'realInstalls'>;
  history: readonly HistoryPoint[];
  foundAt: number;
  now: number;
}): { dueAt: number; speed: number } | null {
  if (!g.released || now - Date.parse(g.released) > WATCH_DAYS * DAY) return null;
  const last = history.at(-1);
  const before = history.at(-2);
  const speed =
    last && before
      ? ((last.installs - before.installs) / (Date.parse(last.date) - Date.parse(before.date))) * DAY
      : (g.launchVelocity ?? 0);
  if (speed * 7 >= TAKING_OFF) return { dueAt: now + DAY, speed: Math.round(speed) };
  const check = FIRST_CHECKS.map((d) => foundAt + d * DAY).find((t) => t > now);
  if (check) return { dueAt: check, speed: 0 };
  return (g.realInstalls ?? g.installs) < FORGOTTEN ? null : { dueAt: now + 7 * DAY, speed: 0 };
}
