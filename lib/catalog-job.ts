import { fetchApp, fetchChart, fetchNewestReviews, isBusy, isNotFound, type PlayLocale } from './gplay.ts';
import { growthOf } from './growth.ts';
import { toGame } from './normalize.ts';
import { mapPool } from './pool.ts';
import { addDay, historyOf, readingOf, type CatalogFile, type Reading, type Snapshots } from './snapshots.ts';
import { GENRES, type Game } from './types.ts';
import { REVIEWS_READ, voiceOf, type Voice } from './voice.ts';

/** The daily job behind scripts/update-catalog.mjs. It never asks for data safety or permissions. */
export interface JobOptions {
  locale: PlayLocale;
  /** Always tracked, whether they are in a chart or not. */
  watchlist: string[];
  /** Games to track in total. */
  limit: number;
  snapshots: Snapshots | null;
  /** Yesterday's catalog, which stands in for a game that cannot be read today. */
  previous: CatalogFile | null;
  /** Games whose newest reviews are read. The default gets to every game about once a week; 0 turns it off. */
  reviewsPerDay?: number;
  workers?: number;
  /** Pause of each worker between two pages. */
  delay?: number;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
  log?: (message: string) => void;
}

const CHART_SIZE = 200;
const COLLECTIONS = ['TOP_FREE', 'TOP_PAID', 'GROSSING'] as const;
const ATTEMPTS = 5;
/** Share of the places that always goes to the best ranked games; the rest favours games with a history. */
const FRESH_SHARE = 2 / 3;
const MAX_FAILURES = 0.2;
/** At least the whole current and previous month, because those files are written again. */
export const KEEP_DAYS = 62;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Tries again after 2, 4, 8 and 16 seconds, unless the page simply does not exist. */
export async function withRetry<T>(work: () => Promise<T>, sleep = wait): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await work();
    } catch (error) {
      if (attempt >= ATTEMPTS || isNotFound(error)) throw error;
      await sleep(1000 * 2 ** attempt * (1 + Math.random() / 4));
    }
  }
}

/** Best position of every charted game, and the ids ordered so that all genres get their turn. */
export function mergeCharts(charts: (string[] | null)[]) {
  const ranks = new Map<string, number>();
  for (let i = 0; i < CHART_SIZE; i++)
    for (const chart of charts) {
      const id = chart?.[i];
      if (id && !ranks.has(id)) ranks.set(id, i + 1);
    }
  return ranks;
}

/** Watchlist first, then the best ranked, then games that already have a history, then the rest. */
export function chooseGames(watchlist: string[], ranked: string[], tracked: string[], limit: number): string[] {
  const chosen = new Set(watchlist);
  const fill = (ids: string[], upTo: number) => {
    for (const id of ids) {
      if (chosen.size >= upTo) return;
      chosen.add(id);
    }
  };
  fill(ranked, Math.max(chosen.size, Math.round(limit * FRESH_SHARE)));
  fill(tracked, limit);
  fill(ranked, limit);
  return [...chosen];
}

export async function runCatalogJob({
  locale, watchlist, limit, previous, reviewsPerDay = Math.ceil(limit / 7), workers = 3, delay = 350, now = () => new Date(), sleep = wait, log = () => {}, ...options
}: JobOptions): Promise<{ catalog: CatalogFile; snapshots: Snapshots }> {
  const { country } = locale;
  const sameCountry = options.snapshots?.country === country;
  const old = sameCountry ? options.snapshots! : { country, days: [] };

  const wanted = GENRES.flatMap((g) => COLLECTIONS.map((collection) => ({ category: `GAME_${g.id}`, collection, num: CHART_SIZE })));
  const charts = await mapPool(wanted, workers, async (chart) => {
    const ids = await withRetry(() => fetchChart(chart, locale), sleep);
    await sleep(delay);
    return ids;
  });
  const missing = charts.filter((c) => c === null).length;
  if (missing > wanted.length / 2) throw new Error(`${missing} of ${wanted.length} charts could not be read.`);
  const ranks = mergeCharts(charts);
  const ids = chooseGames(watchlist, [...ranks.keys()], Object.keys(old.days.at(-1)?.games ?? {}), limit);
  log(`Found ${ranks.size} charted games in ${wanted.length - missing} charts. Reading ${ids.length} pages.`);

  let failures = 0;
  const failed = new Set<string>();
  const pages = await mapPool(
    ids,
    workers,
    async (appId) => {
      try {
        const page = await withRetry(() => fetchApp(appId, locale), sleep);
        return toGame(page, now().toISOString());
      } catch (error) {
        if (!isNotFound(error)) {
          failures++;
          failed.add(appId);
        }
        if (watchlist.includes(appId)) log(`Watchlist: ${appId} ${isNotFound(error) ? 'is not on Google Play in this country' : 'could not be read'}.`);
        throw error;
      } finally {
        await sleep(delay * (0.75 + Math.random() / 2));
      }
    },
    (done, total) => done % 100 === 0 && log(`${done} of ${total}`),
  );
  const games = pages.filter((g): g is Game => g !== null);
  // Bad data would stay in the history for a month, so a bad day is better skipped.
  if (games.length === 0 || failures > ids.length * MAX_FAILURES) throw new Error(`${failures} of ${ids.length} pages could not be read.`);

  const at = now().toISOString();
  const today = at.slice(0, 10);
  // A milestone among exact counts would look like a sudden jump, so those games are not measured.
  const readings: Record<string, Reading> = Object.fromEntries(
    games.filter((g) => g.realInstalls !== null).map((g) => [g.appId, readingOf(g, ranks.get(g.appId) ?? null)]),
  );
  const snapshots = addDay(old, today, readings, KEEP_DAYS);
  const measured = games.map((g) => {
    const history = Object.hasOwn(readings, g.appId) ? historyOf(snapshots, g.appId) : [];
    return history.length ? { ...g, ...growthOf(history, g.released, 'tracked') } : g;
  });
  const known = new Map(previous?.country === country ? previous.games.flatMap((g) => (g.voice ? [[g.appId, g.voice] as const] : [])) : []);
  const read = await readVoices(measured, known, { locale, today, count: reviewsPerDay, workers, delay, sleep });
  if (reviewsPerDay > 0) log(`Read the reviews of ${read.size} games.`);
  const heard = measured.map((g) => {
    const voice = read.get(g.appId) ?? known.get(g.appId);
    return voice ? { ...g, voice } : g;
  });
  const kept = previous?.country === country ? previous.games.filter((g) => failed.has(g.appId)) : [];
  log(`Saved ${measured.length} games${kept.length ? `, and kept ${kept.length} from the last run` : ''}. ${snapshots.days.length} days of history.`);
  return { catalog: { lastUpdatedAt: at, country, games: [...heard, ...kept] }, snapshots };
}

const VOICE_DAYS = 7;
/** Reviews are an extra. When Google does not want to give them, the job goes on without. */
const PATIENCE = 5;

/** Reads the newest reviews of the games that waited longest and keeps nothing but counts. */
async function readVoices(
  games: Game[],
  known: ReadonlyMap<string, Voice>,
  { locale, today, count, workers, delay, sleep }: { locale: PlayLocale; today: string; count: number; workers: number; delay: number; sleep: (ms: number) => Promise<void> },
): Promise<Map<string, Voice>> {
  const lastRead = (g: Game) => known.get(g.appId)?.readOn ?? '';
  const due = games
    .filter((g) => g.ratingCount > 0 && (!lastRead(g) || Date.parse(today) - Date.parse(lastRead(g)) >= VOICE_DAYS * 86_400_000))
    .sort((a, b) => lastRead(a).localeCompare(lastRead(b)))
    .slice(0, count);
  const voices = new Map<string, Voice>();
  let failures = 0;
  await mapPool(due, workers, async (g) => {
    if (failures >= PATIENCE) return;
    try {
      const voice = voiceOf(await fetchNewestReviews(g.appId, REVIEWS_READ, locale), today);
      failures = 0;
      if (voice) voices.set(g.appId, voice);
    } catch (error) {
      failures = isBusy(error) ? PATIENCE : failures + 1;
    }
    await sleep(delay * (0.75 + Math.random() / 2));
  });
  return voices;
}

/** Accepts a plain list or { "games": [...] }. Returns what cannot be an app id separately. */
export function parseWatchlist(text: string): { ids: string[]; invalid: string[] } {
  const value = JSON.parse(text) as unknown;
  const list = Array.isArray(value) ? value : (value as { games?: unknown })?.games;
  if (!Array.isArray(list)) throw new Error('data/watchlist.json needs a list called "games".');
  const entries = [...new Set(list.map((entry) => String(entry).trim()))];
  const isId = (id: string) => /^[a-z]\w*(\.\w+)+$/i.test(id);
  return { ids: entries.filter(isId), invalid: entries.filter((e) => !isId(e)) };
}
