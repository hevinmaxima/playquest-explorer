import { createHash } from 'node:crypto';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import {
  activeChips,
  DAY,
  normalizeText,
  popularityOf,
  priceScaleFrom,
  priceScaleOf,
  searchText,
  suggestRelaxations,
  weightedRating,
  type Filters,
  type PriceScale,
} from '../filters.ts';
import { withDemoGrowth } from '../demo.ts';
import { growthOf, LIBRARY_WINDOW, restoreGame } from '../growth.ts';
import { benchmarksOf, withInsights, type BenchmarkRow, type Benchmarks } from '../insights.ts';
import { marketLines, type MarketAnswer, type MarketBy } from '../market.ts';
import { monetizationTierOf } from '../monetization.ts';
import { PAGE_SIZE, type QueryResult } from '../query.ts';
import { firstDay, marketOf, RADAR_ROWS, SAMPLE_WINDOW, type Radar, type RadarQuery } from '../radar.ts';
import type { CatalogFile, Snapshots } from '../snapshots.ts';
import { usable } from '../voice.ts';
import { GENRES, MONETIZATION_TIERS, type Game, type Genre, type HistoryPoint } from '../types.ts';
import type { ExplorerState } from '../url-state.ts';
import { DAILY_PLACES, nextCheck, WATCH_DAYS } from './watch.ts';
import { measuredSince, orderOf, whereOf } from './where.ts';

// Looked up at run time, so bundlers do not try to resolve this built-in module.
const { DatabaseSync: Database } = process.getBuiltinModule('node:sqlite');

/**
 * Order in which pages are read, highest first. `listed` games with 10K+ downloads come before links,
 * smaller ones after. `other` marks apps that a list calls something else than a game. `fresh` is an app
 * that was not on Google's list the time before.
 */
export const PRIORITY = {
  asked: 3, fresh: 2.2, sample: 2, listed: 0.9, linked: 0.8, listedSmall: 0.75, known: 0.7, refresh: 0.45, other: 0.01,
} as const;

const bonus = (installs: number) => Math.log10(installs + 1) / 200;
export const listedPriority = (installs: number) =>
  (installs >= 1e4 ? PRIORITY.listed : PRIORITY.listedSmall) + (installs >= 1e4 ? bonus(installs) : 0);

export interface PageResult {
  appId: string;
  /** Null when the page is not a game, or no longer exists. */
  game: Game | null;
  links: string[];
}

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA busy_timeout = 10000;
PRAGMA cache_size = -65536;
CREATE TABLE IF NOT EXISTS games (
  appId TEXT PRIMARY KEY, genre TEXT, developer TEXT, rating REAL, ratingCount INT, installs INT, price REAL,
  onSale INT, hasAds INT, hasIap INT, playPass INT, offline INT, multiplayer INT, controller INT, editorsChoice INT,
  released INT, updated INT, sizeMb REAL, contentRating TEXT, weighted REAL, popularity REAL,
  sampled INT NOT NULL DEFAULT 0, checkedAt INT, title TEXT, developerText TEXT, text TEXT,
  listed INT NOT NULL DEFAULT 0,
  installsGained7d REAL NOT NULL DEFAULT 0, growthRate7d REAL NOT NULL DEFAULT 0, rankChange7d INT, launchVelocity REAL,
  tier INT NOT NULL DEFAULT 0, measuredOn INT,
  oneStarPct REAL, exactInstalls INT, acceleration REAL, chartRank INT, dna TEXT,
  recentRating REAL, loyal INT, quitting INT
);
-- Kept apart so that filtering never has to read past the bulky part.
CREATE TABLE IF NOT EXISTS cards (appId TEXT PRIMARY KEY, json TEXT) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS others (appId TEXT PRIMARY KEY, checkedAt INT) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS queue (appId TEXT PRIMARY KEY, priority REAL, sampled INT) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT) WITHOUT ROWID;
-- What was measured on each day (days since 1970). A rank of 0 means that no chart was looked at.
CREATE TABLE IF NOT EXISTS readings (
  appId TEXT, day INT, installs INT, ratings INT, rating REAL, rank INT, PRIMARY KEY (appId, day)
) WITHOUT ROWID;
-- New games, and when to read them again. Speed is in downloads per day.
CREATE TABLE IF NOT EXISTS watch (appId TEXT PRIMARY KEY, foundAt INT, dueAt INT, speed REAL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS watch_speed ON watch (speed DESC, dueAt);
-- Every app that was ever on Google's list, as a number made from its id to save space.
CREATE TABLE IF NOT EXISTS seen (id INTEGER PRIMARY KEY);
CREATE INDEX IF NOT EXISTS queue_priority ON queue (priority DESC);
CREATE INDEX IF NOT EXISTS games_popularity ON games (popularity DESC, ratingCount DESC, appId);
CREATE INDEX IF NOT EXISTS games_genre ON games (genre, popularity DESC);
-- Holds every filter and sort column, so most queries never touch the much larger table.
CREATE INDEX IF NOT EXISTS games_filter ON games (
  genre, sampled, rating, ratingCount, installs, price, onSale, hasAds, hasIap, playPass, offline, multiplayer,
  controller, editorsChoice, released, updated, sizeMb, contentRating, weighted, popularity, developer, appId
);
CREATE INDEX IF NOT EXISTS games_price ON games (price) WHERE price > 0;
CREATE INDEX IF NOT EXISTS games_sampled ON games (sampled) WHERE sampled = 1;
`;

const COLUMNS = [
  'appId', 'genre', 'developer', 'rating', 'ratingCount', 'installs', 'price', 'onSale', 'hasAds', 'hasIap', 'playPass',
  'offline', 'multiplayer', 'controller', 'editorsChoice', 'released', 'updated', 'sizeMb', 'contentRating', 'weighted',
  'popularity', 'sampled', 'checkedAt', 'title', 'developerText', 'text', 'listed', 'installsGained7d', 'growthRate7d',
  'rankChange7d', 'launchVelocity', 'tier', 'measuredOn',
  'oneStarPct', 'exactInstalls', 'acceleration', 'chartRank', 'dna',
  'recentRating', 'loyal', 'quitting',
];
const PUT_GAME = `INSERT INTO games (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})
  ON CONFLICT (appId) DO UPDATE SET ${COLUMNS.slice(1)
    .map((c) => (c === 'sampled' ? 'sampled = max(sampled, excluded.sampled)' : `${c} = excluded.${c}`))
    .join(', ')}`;

const day = (iso: string | null) => (iso ? Math.floor(Date.parse(iso) / DAY) : null);
/** "|Roguelike|Offline|", so that one style can be searched for exactly. */
const dnaText = (g: Pick<Game, 'gameplayDNA'>) => (g.gameplayDNA.length ? `|${g.gameplayDNA.join('|')}|` : null);
const bit = (b: boolean) => (b ? 1 : 0);
const dayOf = (time: number) => Math.floor(time / DAY);
const dateOf = (dayNumber: number) => new Date(dayNumber * DAY).toISOString().slice(0, 10);
/** 52 bits, which fits a JavaScript number. Two of five million ids colliding is very unlikely. */
const idNumber = (appId: string) => parseInt(createHash('sha1').update(appId).digest('hex').slice(0, 13), 16);
const NOT_LOOKED = 0;
/** Stored as a number, so the order of MONETIZATION_TIERS must not change. */
const tierNumber = (g: Parameters<typeof monetizationTierOf>[0]) => MONETIZATION_TIERS.indexOf(monetizationTierOf(g));

/** One country's games, stored in a single SQLite file. */
export class Library {
  readonly db: DatabaseSync;
  private statements = new Map<string, ReturnType<DatabaseSync['prepare']>>();

  constructor(file: string) {
    this.db = new Database(file);
    this.db.exec(SCHEMA);
    // Libraries made before lists could be imported do not have this column yet.
    const columns = this.db.prepare("SELECT name FROM pragma_table_info('games')").all() as { name: string }[];
    if (!columns.some((c) => c.name === 'listed')) this.db.exec('ALTER TABLE games ADD COLUMN listed INT NOT NULL DEFAULT 0');
    // They also put games that were already read far too early in the queue.
    this.db.exec(`UPDATE queue SET priority = ${PRIORITY.known} WHERE priority = 0.95`);
    this.db.exec('CREATE INDEX IF NOT EXISTS games_listed ON games (listed) WHERE listed = 1');
    if (!columns.some((c) => c.name === 'tier')) this.addGrowthColumns();
    if (!columns.some((c) => c.name === 'measuredOn')) this.addReadings();
    if (!columns.some((c) => c.name === 'dna')) this.addInsightColumns();
    if (!columns.some((c) => c.name === 'quitting')) this.addVoiceColumns();
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS games_measured ON games (measuredOn) WHERE measuredOn IS NOT NULL;
      CREATE INDEX IF NOT EXISTS games_released ON games (released DESC) WHERE released IS NOT NULL;
      CREATE INDEX IF NOT EXISTS games_growing ON games (installsGained7d DESC) WHERE installsGained7d > 0;
      CREATE INDEX IF NOT EXISTS games_tier ON games (tier, popularity DESC);
    `);
  }

  /** For libraries made before growth was tracked. Only adds; nothing that was collected is changed. */
  private addGrowthColumns() {
    this.transaction(() => {
      // Another process may have done this while we waited for our turn.
      if (this.db.prepare("SELECT 1 FROM pragma_table_info('games') WHERE name = 'tier'").get()) return;
      this.db.exec(`
        ALTER TABLE games ADD COLUMN installsGained7d REAL NOT NULL DEFAULT 0;
        ALTER TABLE games ADD COLUMN growthRate7d REAL NOT NULL DEFAULT 0;
        ALTER TABLE games ADD COLUMN rankChange7d INT;
        ALTER TABLE games ADD COLUMN launchVelocity REAL;
        ALTER TABLE games ADD COLUMN tier INT NOT NULL DEFAULT 0;
      `);
      const tier = (price: number, hasIap: boolean, hasAds: boolean) =>
        tierNumber({ price, hasIap, hasAds, currency: 'USD', iapRange: null });
      this.db.exec(`UPDATE games SET tier = CASE WHEN price > 0 THEN ${tier(1, false, false)}
        WHEN hasIap = 1 AND hasAds = 1 THEN ${tier(0, true, true)} WHEN hasIap = 1 THEN ${tier(0, true, false)}
        WHEN hasAds = 1 THEN ${tier(0, false, true)} ELSE ${tier(0, false, false)} END`);
      // The price range of purchases is only in the card, and only for games whose page was read.
      const update = this.db.prepare('UPDATE games SET tier = ? WHERE appId = ?');
      const cards = this.db.prepare('SELECT json FROM cards JOIN games USING (appId) WHERE hasIap = 1 AND listed = 0').all();
      for (const { json } of cards as { json: string }[]) {
        const g = JSON.parse(json) as Game;
        if (g.iapRange) update.run(tierNumber(g), g.appId);
      }
    });
  }

  /** For libraries made before readings were kept. What is already known becomes the first reading. */
  private addReadings() {
    this.transaction(() => {
      if (this.db.prepare("SELECT 1 FROM pragma_table_info('games') WHERE name = 'measuredOn'").get()) return;
      this.db.exec(`
        ALTER TABLE games ADD COLUMN measuredOn INT;
        INSERT OR IGNORE INTO readings
          SELECT appId, checkedAt / ${DAY}, json ->> 'realInstalls', json ->> 'ratingCount', json ->> 'rating', ${NOT_LOOKED}
          FROM games JOIN cards USING (appId)
          WHERE listed = 0 AND json ->> 'realInstalls' IS NOT NULL AND NOT coalesce(json ->> 'demoInstalls', 0);
      `);
      this.db
        .prepare('INSERT OR IGNORE INTO watch SELECT appId, checkedAt, checkedAt, coalesce(launchVelocity, 0) FROM games WHERE listed = 0 AND released >= ?')
        .run(dayOf(Date.now()) - WATCH_DAYS);
    });
  }

  /** For libraries made before games were judged. */
  private addInsightColumns() {
    this.transaction(() => {
      if (this.db.prepare("SELECT 1 FROM pragma_table_info('games') WHERE name = 'dna'").get()) return;
      for (const column of ['oneStarPct REAL', 'exactInstalls INT', 'acceleration REAL', 'chartRank INT', 'dna TEXT'])
        this.db.exec(`ALTER TABLE games ADD COLUMN ${column}`);
      const update = this.db.prepare('UPDATE games SET dna = ?, exactInstalls = ? WHERE appId = ?');
      const now = new Date().toISOString();
      const cards = this.db.prepare('SELECT json FROM cards JOIN games USING (appId) WHERE listed = 0').all();
      for (const { json } of cards as { json: string }[]) {
        const g = restoreGame(JSON.parse(json) as Game, now);
        update.run(dnaText(g), g.demoInstalls ? null : g.realInstalls, g.appId);
      }
      // Taking over the daily file once more fills in the rest.
      this.db.exec("DELETE FROM meta WHERE key = 'daily'");
    });
  }

  /** For libraries made before reviews were counted. The daily file brings the numbers. */
  private addVoiceColumns() {
    this.transaction(() => {
      if (this.db.prepare("SELECT 1 FROM pragma_table_info('games') WHERE name = 'quitting'").get()) return;
      for (const column of ['recentRating REAL', 'loyal INT', 'quitting INT']) this.db.exec(`ALTER TABLE games ADD COLUMN ${column}`);
      this.db.exec("DELETE FROM meta WHERE key = 'daily'");
    });
  }

  close() {
    this.statements.clear();
    this.db.close();
  }

  private prepare(sql: string) {
    let statement = this.statements.get(sql);
    if (!statement) {
      statement = this.db.prepare(sql);
      this.statements.set(sql, statement);
      if (this.statements.size > 200) this.statements.delete(this.statements.keys().next().value!);
    }
    return statement;
  }
  private all<T>(sql: string, ...params: SQLInputValue[]) {
    return this.prepare(sql).all(...params) as T[];
  }
  private one<T>(sql: string, ...params: SQLInputValue[]) {
    return this.prepare(sql).get(...params) as T | undefined;
  }
  private run(sql: string, ...params: SQLInputValue[]) {
    return this.prepare(sql).run(...params);
  }

  private inTransaction = false;
  /** All or nothing. Inside another transaction, the work simply becomes part of it. */
  transaction(work: () => void) {
    if (this.inTransaction) return work();
    this.db.exec('BEGIN IMMEDIATE');
    this.inTransaction = true;
    try {
      work();
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    } finally {
      this.inTransaction = false;
    }
  }

  /* ---------- Notes that survive a restart ---------- */

  getMeta<T>(key: string): T | null {
    const row = this.one<{ value: string }>('SELECT value FROM meta WHERE key = ?', key);
    return row ? (JSON.parse(row.value) as T) : null;
  }
  setMeta(key: string, value: unknown) {
    this.run('INSERT OR REPLACE INTO meta VALUES (?, ?)', key, JSON.stringify(value));
  }

  /* ---------- Writing ---------- */

  private putGame(g: Game, checkedAt: number, sampled: boolean) {
    const voice = usable(g.voice);
    this.run(
      PUT_GAME,
      g.appId, g.genre, g.developer, g.rating, g.ratingCount, g.installs, g.price, bit(g.originalPrice !== null),
      bit(g.hasAds), bit(g.hasIap), bit(g.playPass), bit(g.offline), bit(g.multiplayer), bit(g.controller),
      bit(g.editorsChoice), day(g.released), day(g.updated), g.sizeMb, g.contentRating, weightedRating(g),
      popularityOf(g), bit(sampled), checkedAt, normalizeText(g.title), normalizeText(g.developer), searchText(g),
      bit(!!g.listedOn), g.installsGained7d, g.growthRate7d, g.rankChange7d, g.launchVelocity, tierNumber(g),
      g.growthSource === 'tracked' ? day(g.growthAsOf) : null,
      g.oneStarPct, g.demoInstalls ? null : g.realInstalls, g.acceleration, g.chartRank, dnaText(g),
      voice?.average ?? null, voice?.topics.loyal ?? null, voice?.topics.quitting ?? null,
    );
    this.run('INSERT OR REPLACE INTO cards VALUES (?, ?)', g.appId, JSON.stringify(g));
  }

  addGames(games: Game[], checkedAt = Date.now()) {
    if (games.length) this.transaction(() => games.forEach((g) => this.putPage(g, checkedAt, false)));
  }

  /* ---------- Readings ---------- */

  /** Saves a game as its store page was read at `now`, together with the reading and what follows from it. */
  private putPage(g: Game, now: number, sampled: boolean) {
    const real = g.growthSource === 'none' && !g.listedOn && !g.demoInstalls && g.realInstalls !== null;
    if (real) this.record(g.appId, dayOf(now), [g.realInstalls!, g.ratingCount, g.rating, NOT_LOOKED]);
    // A store page says nothing about reviews, so what is known stays.
    const voice = g.voice ?? this.voiceOf(g.appId);
    this.putGame(this.withGrowth(voice ? { ...g, voice } : g, now), now, sampled);
    if (real) this.watch(g, now);
  }

  private voiceOf(appId: string) {
    const row = this.one<{ voice: string | null }>("SELECT json -> 'voice' voice FROM cards WHERE appId = ?", appId);
    return row?.voice ? (JSON.parse(row.voice) as Game['voice']) : null;
  }

  /** Counters only go up, and a chart rank is never lost to a reading that did not look at the charts. */
  private record(appId: string, dayNumber: number, [installs, ratings, rating, rank]: [number, number, number | null, number | null]) {
    this.run(
      `INSERT INTO readings VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (appId, day) DO UPDATE SET
         installs = max(installs, excluded.installs), ratings = max(ratings, excluded.ratings), rating = excluded.rating,
         rank = CASE WHEN excluded.rank = ${NOT_LOOKED} THEN rank ELSE excluded.rank END`,
      appId, dayNumber, installs, ratings, rating, rank,
    );
  }

  /** Every reading of a game, oldest first. Between two looks at the charts, the last rank still stands. */
  history(appId: string): HistoryPoint[] {
    const rows = this.all<Omit<HistoryPoint, 'date'> & { day: number }>(
      'SELECT day, installs, ratings, rating, rank FROM readings WHERE appId = ? ORDER BY day', appId,
    );
    let seen = { rank: null as number | null, day: -Infinity };
    return rows.map(({ day: d, installs, ratings, rating, rank }) => {
      if (rank !== NOT_LOOKED) seen = { rank, day: d };
      return { date: dateOf(d), installs, ratings, rating, rank: d - seen.day <= 7 ? seen.rank : null };
    });
  }

  pruneReadings(now: number) {
    this.run('DELETE FROM readings WHERE day < ?', dayOf(now) - 365);
  }

  private watch(g: Game, now: number) {
    const known = this.one<{ foundAt: number }>('SELECT foundAt FROM watch WHERE appId = ?', g.appId);
    const foundAt = known?.foundAt ?? now;
    const next = nextCheck({ game: g, history: this.history(g.appId), foundAt, now });
    if (!next) {
      if (known) this.run('DELETE FROM watch WHERE appId = ?', g.appId);
      return;
    }
    if (next.speed > 0) {
      const faster = this.one<{ n: number }>('SELECT count(*) n FROM watch WHERE speed > ? AND appId <> ?', next.speed, g.appId)!.n;
      if (faster >= DAILY_PLACES) next.dueAt = now + 7 * DAY;
    }
    this.run('INSERT OR REPLACE INTO watch VALUES (?, ?, ?, ?)', g.appId, foundAt, next.dueAt, next.speed);
  }

  /** New games that should be read again by now, fastest growing first. */
  dueWatched = (now: number, limit: number) =>
    this.all<{ appId: string }>('SELECT appId FROM watch WHERE dueAt <= ? ORDER BY speed DESC, dueAt LIMIT ?', now, limit).map((r) => r.appId);

  postpone(appId: string, until: number) {
    this.run('UPDATE watch SET dueAt = max(dueAt, ?) WHERE appId = ?', until, appId);
  }

  /** Notes the ids and returns those that were never seen before. */
  markSeen(appIds: string[]): string[] {
    const fresh: string[] = [];
    this.transaction(() => {
      for (const id of appIds) if (this.run('INSERT OR IGNORE INTO seen VALUES (?)', idNumber(id)).changes) fresh.push(id);
    });
    return fresh;
  }

  /**
   * Takes over what the daily job measured. Where this computer read a page later, its facts stay. A file
   * that is not newer than the last one changes nothing.
   */
  mergeDaily(file: CatalogFile, days: Snapshots['days']) {
    const last = this.getMeta<string>('daily');
    if (last !== null && last >= file.lastUpdatedAt) return;
    const readAt = Date.parse(file.lastUpdatedAt);
    this.transaction(() => {
      for (const { date, games } of days) {
        if (last !== null && date < last.slice(0, 10)) continue;
        for (const [appId, reading] of Object.entries(games)) this.record(appId, day(date)!, reading);
      }
      for (const game of file.games) {
        const known = this.one<{ checkedAt: number; listed: number }>('SELECT checkedAt, listed FROM games WHERE appId = ?', game.appId);
        const newer = known && !known.listed && known.checkedAt > readAt ? this.getGame(game.appId) : null;
        const facts = newer ? { ...newer, voice: game.voice ?? newer.voice } : game;
        const checkedAt = newer ? known!.checkedAt : readAt;
        this.putGame(this.withGrowth(facts, checkedAt), checkedAt, false);
        this.watch(facts, checkedAt);
      }
      this.setMeta('daily', file.lastUpdatedAt);
      if (this.asOf() < file.lastUpdatedAt) this.setMeta('asOf', file.lastUpdatedAt);
    });
  }

  /**
   * Growth from our own readings. Without enough of them, games that ship with demo growth keep that,
   * based on the new facts, and all others have none.
   */
  private withGrowth(g: Game, now: number): Game {
    const history = this.history(g.appId);
    if (history.length) {
      const growth = growthOf(history, g.released, 'tracked', LIBRARY_WINDOW);
      if (growth.growthSource === 'tracked') return { ...g, ...growth };
      if (g.growthSource === 'tracked') return { ...g, ...growth };
    }
    if (g.growthSource !== 'none') return g;
    const row = this.one<{ json: string }>('SELECT json FROM cards WHERE appId = ?', g.appId);
    const wasDemo = !!row && (JSON.parse(row.json) as Game).growthSource === 'demo';
    return wasDemo ? withDemoGrowth(g, new Date(now).toISOString()) : g;
  }

  /** Adds demo growth to the bundled games of a library that was made before there was any. */
  addDemoGrowth(appIds: string[], asOf: string) {
    this.transaction(() => {
      for (const appId of appIds) {
        const known = this.getGame(appId);
        if (!known || known.growthSource !== 'none') continue;
        const g = withDemoGrowth(known, asOf);
        this.run(
          'UPDATE games SET installsGained7d = ?, growthRate7d = ?, rankChange7d = ?, launchVelocity = ? WHERE appId = ?',
          g.installsGained7d, g.growthRate7d, g.rankChange7d, g.launchVelocity, appId,
        );
        this.run('INSERT OR REPLACE INTO cards VALUES (?, ?)', appId, JSON.stringify(g));
      }
    });
  }

  /**
   * Takes over rows from a published list. Facts read from the store itself are never replaced, and
   * every listed game is queued, so that its page gets read as well.
   */
  saveListed(rows: { appId: string; game: Game | null; isGame: boolean }[], withFacts: boolean) {
    if (rows.length === 0) return;
    this.transaction(() => {
      for (const { appId, game, isGame } of rows) {
        const known = this.one<{ listed: number; checkedAt: number }>(
          'SELECT listed, checkedAt FROM games WHERE appId = ?',
          appId,
        );
        if (known?.listed === 0 || this.one('SELECT 1 FROM others WHERE appId = ?', appId)) continue;
        const listedAt = game ? Date.parse(game.listedOn!) : 0;
        if (game && withFacts && !(known && known.checkedAt >= listedAt)) this.putGame(game, listedAt, false);
        const priority = isGame ? listedPriority(game?.installs ?? 0) : PRIORITY.other;
        this.run(
          `INSERT INTO queue VALUES (?, ?, 0) ON CONFLICT (appId) DO UPDATE SET
             priority = excluded.priority WHERE sampled = 0 AND priority <> excluded.priority`,
          appId, priority,
        );
      }
    });
  }

  /** Stores finished pages and queues the unknown apps they link to. Returns how many games were new. */
  savePages(pages: PageResult[], now = Date.now()): number {
    if (pages.length === 0) return 0;
    let added = 0;
    this.transaction(() => {
      for (const { appId, game, links } of pages) {
        const queued = this.one<{ sampled: number }>('SELECT sampled FROM queue WHERE appId = ?', appId);
        this.run('DELETE FROM queue WHERE appId = ?', appId);
        if (game) {
          if (!this.one('SELECT 1 FROM games WHERE appId = ?', appId)) added++;
          this.putPage(game, now, queued?.sampled === 1);
          this.run('DELETE FROM others WHERE appId = ?', appId);
          // Links from popular pages tend to lead to popular games.
          for (const link of links) this.enqueueOne(link, PRIORITY.linked + bonus(game.installs), false);
        } else {
          this.run('INSERT OR REPLACE INTO others VALUES (?, ?)', appId, now);
          this.run('DELETE FROM games WHERE appId = ?', appId);
          this.run('DELETE FROM cards WHERE appId = ?', appId);
          this.run('DELETE FROM watch WHERE appId = ?', appId);
          this.run('DELETE FROM readings WHERE appId = ?', appId);
        }
      }
      this.setMeta('asOf', new Date(now).toISOString());
    });
    return added;
  }

  private enqueueOne(appId: string, priority: number, sampled: boolean) {
    if (
      this.one(
        'SELECT 1 FROM games WHERE appId = ? AND listed = 0 UNION ALL SELECT 1 FROM others WHERE appId = ?',
        appId, appId,
      )
    ) {
      if (sampled) this.run('UPDATE games SET sampled = 1 WHERE appId = ?', appId);
      return;
    }
    // What a list says about an app beats any guess, but the random sample must be read in full.
    this.run(
      `INSERT INTO queue VALUES (?, ?, ?) ON CONFLICT (appId) DO UPDATE SET sampled = max(sampled, excluded.sampled),
         priority = CASE WHEN priority <= ${PRIORITY.other} AND excluded.sampled = 0 THEN priority
                         ELSE max(priority, excluded.priority) END`,
      appId, priority, bit(sampled),
    );
  }

  /** Queues apps whose page was never read. */
  enqueue(entries: { appId: string; priority: number }[], sampled = false) {
    this.transaction(() => entries.forEach((e) => this.enqueueOne(e.appId, e.priority, sampled)));
  }

  /** Queues games whose data is older than the given time. */
  enqueueStale(before: number) {
    this.run('INSERT OR IGNORE INTO queue SELECT appId, ?, 0 FROM games WHERE checkedAt < ? AND listed = 0', PRIORITY.refresh, before);
  }

  /** Queues games already in the library, so that their links get followed too. */
  enqueueKnown(appIds: string[]) {
    this.transaction(() =>
      appIds.forEach((id) => this.run('INSERT OR IGNORE INTO queue VALUES (?, ?, 0)', id, PRIORITY.known)),
    );
  }

  /* ---------- Reading ---------- */

  nextInQueue(limit: number) {
    return this.all<{ appId: string; priority: number }>(
      'SELECT appId, priority FROM queue ORDER BY priority DESC LIMIT ?',
      limit,
    );
  }
  queueLength = () => this.one<{ n: number }>('SELECT count(*) n FROM queue')!.n;
  size = () => this.one<{ n: number }>('SELECT count(*) n FROM games')!.n;
  /** Games known only from a list, whose page still has to be read. */
  listedGames = () => this.one<{ n: number }>('SELECT count(*) n FROM games WHERE listed = 1')!.n;
  sampledGames = () => this.one<{ n: number }>('SELECT count(*) n FROM games WHERE sampled = 1')!.n;
  sampleLeft = () => this.one<{ n: number }>('SELECT count(*) n FROM queue WHERE sampled = 1')!.n;
  asOf = () => this.getMeta<string>('asOf') ?? new Date().toISOString();

  /** Random app ids of both kinds, to learn from. */
  examples(limit: number) {
    const ids = (from: string) =>
      this.all<{ appId: string }>(`SELECT appId FROM (${from}) ORDER BY random() LIMIT ?`, limit).map((r) => r.appId);
    return {
      games: ids('SELECT appId FROM games'),
      others: ids(`SELECT appId FROM others UNION ALL SELECT appId FROM queue WHERE priority <= ${PRIORITY.other}`),
    };
  }

  readGames = () => this.all<{ appId: string }>('SELECT appId FROM games WHERE listed = 0').map((r) => r.appId);

  getGame(appId: string, asOf = this.asOf()): Game | null {
    const row = this.one<{ json: string }>('SELECT json FROM cards WHERE appId = ?', appId);
    return row ? restoreGame(JSON.parse(row.json) as Game, asOf) : null;
  }

  missing(appIds: string[]): string[] {
    return appIds.filter((id) => !this.one('SELECT 1 FROM games WHERE appId = ?', id));
  }

  /** Well-known games of one genre, as candidates for "similar games". */
  popularIn(genre: Genre, limit = 1500): Game[] {
    const asOf = this.asOf();
    return this.all<{ json: string }>(
      'SELECT json FROM cards JOIN (SELECT appId FROM games WHERE genre = ? ORDER BY popularity DESC LIMIT ?) USING (appId)',
      genre, limit,
    ).map((r) => restoreGame(JSON.parse(r.json) as Game, asOf));
  }

  byDeveloper(developer: string, limit = 60): Game[] {
    if (!developer) return [];
    const asOf = this.asOf();
    return this.all<{ appId: string }>(
      'SELECT appId FROM games WHERE developer = ? ORDER BY popularity DESC LIMIT ?', developer, limit,
    ).flatMap((r) => this.getGame(r.appId, asOf) ?? []);
  }

  private prices(): PriceScale {
    const first = this.one<{ appId: string }>('SELECT appId FROM games WHERE price > 0 LIMIT 1');
    const currency = first ? this.getGame(first.appId)?.currency : undefined;
    if (!currency || currency === 'USD') return priceScaleOf([], currency);
    const at = (share: number) =>
      this.one<{ price: number }>(
        'SELECT price FROM games WHERE price > 0 ORDER BY price LIMIT 1 OFFSET (SELECT cast(count(*) * ? AS INT) FROM games WHERE price > 0)',
        share,
      )!.price;
    return priceScaleFrom(at(0), at(0.95), currency);
  }

  private known: { key: string; benchmarks: Benchmarks } | null = null;
  /** What is typical of each genre. Remembered until more games are saved. */
  benchmarks(): Benchmarks {
    const asOf = this.asOf();
    const key = `${asOf}|${this.getMeta<string>('daily')}`;
    if (this.known?.key !== key) {
      const rows = this.all<BenchmarkRow>(
        'SELECT genre, growthRate7d, ratingCount, exactInstalls FROM games WHERE measuredOn >= ? AND exactInstalls > 0', measuredSince(asOf),
      );
      this.known = { key, benchmarks: benchmarksOf(rows) };
    }
    return this.known.benchmarks;
  }

  /** A game with the conclusions about it. */
  getJudged(appId: string): Game | null {
    const asOf = this.asOf();
    const game = this.getGame(appId, asOf);
    return game && withInsights(game, { asOf, benchmarks: this.benchmarks() });
  }

  private probe(filters: Filters, asOf: string, saved: string[]) {
    const where = whereOf(filters, asOf, saved, this.benchmarks());
    const row = this.one<{ n: number; best: number | null }>(
      `SELECT count(*) n, max(rating) best FROM games WHERE ${where.text}`,
      ...where.params,
    )!;
    return { count: row.n, bestRating: row.best ?? 0 };
  }

  query({ filters, sort }: ExplorerState, saved: string[], offset: number, searchesStore: boolean): QueryResult {
    const asOf = this.asOf();
    const benchmarks = this.benchmarks();
    const where = whereOf(filters, asOf, saved, benchmarks);
    const order = orderOf(sort, filters.q, asOf);
    const items = this.all<{ appId: string }>(
      `SELECT appId FROM games WHERE ${where.text} ORDER BY ${order.text} LIMIT ${PAGE_SIZE} OFFSET ?`,
      ...where.params, ...order.params, offset,
    ).flatMap((r) => this.getJudged(r.appId) ?? []);
    if (offset > 0) return { items, summary: null };

    // One pass gives the genre counts, the total and the sample behind the estimate.
    const everyGenre = whereOf({ ...filters, genres: [] }, asOf, saved, benchmarks);
    const rows = this.all<{ genre: Genre; n: number; sampled: number }>(
      `SELECT genre, count(*) n, sum(sampled) sampled FROM games WHERE ${everyGenre.text} GROUP BY genre`,
      ...everyGenre.params,
    );
    const counts = Object.fromEntries(GENRES.map((g) => [g.id, 0])) as Record<Genre, number>;
    let total = 0;
    let sampled = 0;
    for (const row of rows) {
      counts[row.genre] = row.n;
      if (filters.genres.length && !filters.genres.includes(row.genre)) continue;
      total += row.n;
      sampled += row.sampled;
    }
    const prices = this.prices();
    const sizes = this.one<{ n: number; known: number }>('SELECT count(*) n, count(sizeMb) known FROM games')!;
    return {
      items,
      summary: {
        total,
        estimate: filters.savedOnly ? null : this.estimate(sampled, total),
        counts,
        prices,
        librarySize: sizes.n,
        knownSizes: sizes.known,
        measured: this.one<{ n: number }>('SELECT count(*) n FROM games WHERE measuredOn >= ?', measuredSince(asOf))!.n,
        asOf,
        suggestions:
          total === 0 && activeChips(filters).length > 0
            ? suggestRelaxations(filters, prices.currency, (f) => this.probe(f, asOf, saved))
            : [],
        complete: true,
        searchesStore,
      },
    };
  }

  /**
   * Scales a random sample of the store up to its full size. Below 15 hits the result would be
   * little better than a guess, so none is given.
   */
  estimate(sampledHits: number, found: number): number | null {
    const sample = this.getMeta<{ files: number; of: number }>('sample');
    if (!sample || sampledHits < 15 || this.sampleLeft() > 0) return null;
    return Math.max(found, Math.round((sampledHits / sample.files) * sample.of));
  }

  /* ---------- Fresh Radar ---------- */

  /** The same as radarOf() in lib/radar.ts, with estimates on top. */
  radar({ days, genre }: RadarQuery): Radar {
    const asOf = this.asOf();
    const where = `released >= ?${genre ? ' AND genre = ?' : ''}`;
    const params = [firstDay(days, asOf), ...(genre ? [genre] : [])];
    const rows = this.all<{ appId: string }>(
      `SELECT appId FROM games WHERE ${where}
       ORDER BY CASE WHEN measuredOn >= ? THEN installsGained7d / 7.0 ELSE coalesce(launchVelocity, 0) END DESC, ratingCount DESC, appId
       LIMIT ${RADAR_ROWS}`,
      ...params, measuredSince(asOf),
    ).flatMap(({ appId }) => this.getGame(appId, asOf) ?? []);
    const total = this.one<{ n: number }>(`SELECT count(*) n FROM games WHERE ${where}`, ...params)!.n;
    return { rows, total, asOf, market: this.sampleMarket() };
  }

  /* ---------- Market ---------- */

  market(by: MarketBy): MarketAnswer {
    const asOf = this.asOf();
    const games = this.all<{ json: string }>('SELECT json FROM cards JOIN games USING (appId) WHERE measuredOn >= ?', measuredSince(asOf)).map(
      ({ json }) => restoreGame(JSON.parse(json) as Game, asOf),
    );
    const first = this.one<{ day: number | null }>(
      `SELECT min(day) day FROM readings WHERE appId IN (SELECT appId FROM games WHERE measuredOn >= ? ORDER BY ratingCount DESC LIMIT 50)`,
      measuredSince(asOf),
    )!.day;
    const newGames = Object.fromEntries((this.sampleMarket()?.rows ?? []).flatMap((r) => (r.genre ? [[r.genre, r.perMonth]] : [])));
    return { ...marketLines(games, by, asOf), asOf, since: first === null ? null : dateOf(first), newGames };
  }

  private sampleMarket(): Radar['market'] {
    const sample = this.getMeta<{ files: number; of: number; at?: number }>('sample');
    if (!sample || this.sampleLeft() > 0) return null;
    // The first version did not note when it took its sample.
    const at = sample.at ?? this.one<{ at: number | null }>('SELECT min(checkedAt) at FROM games WHERE sampled = 1')!.at;
    if (at === null) return null;
    const counts = this.all<{ genre: Genre; games: number; reached: number }>(
      `SELECT genre, count(*) games, sum(installs >= 1000) reached FROM games
       WHERE sampled = 1 AND released BETWEEN ? AND ? GROUP BY genre`,
      dayOf(at) - SAMPLE_WINDOW.from, dayOf(at) - SAMPLE_WINDOW.to,
    );
    return { rows: marketOf(counts, sample.of / sample.files), sampledAt: new Date(at).toISOString() };
  }

  /** Every match, one at a time, for exports of any length. */
  *export({ filters, sort }: ExplorerState, saved: string[]): Generator<Game> {
    const asOf = this.asOf();
    const where = whereOf(filters, asOf, saved, this.benchmarks());
    const order = orderOf(sort, filters.q, asOf);
    // The list of ids is fixed up front, so games collected meanwhile cannot shift the rows.
    const ids = this.db
      .prepare(`SELECT appId FROM games WHERE ${where.text} ORDER BY ${order.text}`)
      .all(...where.params, ...order.params) as { appId: string }[];
    for (const { appId } of ids) {
      const game = this.getJudged(appId);
      if (game) yield game;
    }
  }
}
