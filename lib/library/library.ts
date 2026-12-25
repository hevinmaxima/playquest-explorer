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
import { restoreGame } from '../growth.ts';
import { monetizationTierOf } from '../monetization.ts';
import { PAGE_SIZE, type QueryResult } from '../query.ts';
import { GENRES, MONETIZATION_TIERS, type Game, type Genre } from '../types.ts';
import type { ExplorerState } from '../url-state.ts';
import { orderOf, whereOf } from './where.ts';

// Looked up at run time, so bundlers do not try to resolve this built-in module.
const { DatabaseSync: Database } = process.getBuiltinModule('node:sqlite');

/**
 * Order in which pages are read, highest first. `listed` games with 10K+ downloads come before links,
 * smaller ones after. `other` marks apps that a list calls something else than a game.
 */
export const PRIORITY = {
  asked: 3, sample: 2, listed: 0.9, linked: 0.8, listedSmall: 0.75, known: 0.7, refresh: 0.45, other: 0.01,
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
  tier INT NOT NULL DEFAULT 0
);
-- Kept apart so that filtering never has to read past the bulky part.
CREATE TABLE IF NOT EXISTS cards (appId TEXT PRIMARY KEY, json TEXT) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS others (appId TEXT PRIMARY KEY, checkedAt INT) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS queue (appId TEXT PRIMARY KEY, priority REAL, sampled INT) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT) WITHOUT ROWID;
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
  'rankChange7d', 'launchVelocity', 'tier',
];
const PUT_GAME = `INSERT INTO games (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})
  ON CONFLICT (appId) DO UPDATE SET ${COLUMNS.slice(1)
    .map((c) => (c === 'sampled' ? 'sampled = max(sampled, excluded.sampled)' : `${c} = excluded.${c}`))
    .join(', ')}`;

const day = (iso: string | null) => (iso ? Math.floor(Date.parse(iso) / DAY) : null);
const bit = (b: boolean) => (b ? 1 : 0);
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
    this.db.exec(`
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

  transaction(work: () => void) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      work();
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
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
    this.run(
      PUT_GAME,
      g.appId, g.genre, g.developer, g.rating, g.ratingCount, g.installs, g.price, bit(g.originalPrice !== null),
      bit(g.hasAds), bit(g.hasIap), bit(g.playPass), bit(g.offline), bit(g.multiplayer), bit(g.controller),
      bit(g.editorsChoice), day(g.released), day(g.updated), g.sizeMb, g.contentRating, weightedRating(g),
      popularityOf(g), bit(sampled), checkedAt, normalizeText(g.title), normalizeText(g.developer), searchText(g),
      bit(!!g.listedOn), g.installsGained7d, g.growthRate7d, g.rankChange7d, g.launchVelocity, tierNumber(g),
    );
    this.run('INSERT OR REPLACE INTO cards VALUES (?, ?)', g.appId, JSON.stringify(g));
  }

  addGames(games: Game[], checkedAt = Date.now()) {
    if (games.length) this.transaction(() => games.forEach((g) => this.putGame(this.keepDemo(g, checkedAt), checkedAt, false)));
  }

  /** A store page has no history. Games that ship with demo growth keep it, based on the new facts. */
  private keepDemo(g: Game, now: number): Game {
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
          this.putGame(this.keepDemo(game, now), now, queued?.sampled === 1);
          this.run('DELETE FROM others WHERE appId = ?', appId);
          // Links from popular pages tend to lead to popular games.
          for (const link of links) this.enqueueOne(link, PRIORITY.linked + bonus(game.installs), false);
        } else {
          this.run('INSERT OR REPLACE INTO others VALUES (?, ?)', appId, now);
          this.run('DELETE FROM games WHERE appId = ?', appId);
          this.run('DELETE FROM cards WHERE appId = ?', appId);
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

  private probe(filters: Filters, asOf: string, saved: string[]) {
    const where = whereOf(filters, asOf, saved);
    const row = this.one<{ n: number; best: number | null }>(
      `SELECT count(*) n, max(rating) best FROM games WHERE ${where.text}`,
      ...where.params,
    )!;
    return { count: row.n, bestRating: row.best ?? 0 };
  }

  query({ filters, sort }: ExplorerState, saved: string[], offset: number, searchesStore: boolean): QueryResult {
    const asOf = this.asOf();
    const where = whereOf(filters, asOf, saved);
    const order = orderOf(sort, filters.q, asOf);
    const items = this.all<{ appId: string }>(
      `SELECT appId FROM games WHERE ${where.text} ORDER BY ${order.text} LIMIT ${PAGE_SIZE} OFFSET ?`,
      ...where.params, ...order.params, offset,
    ).flatMap((r) => this.getGame(r.appId, asOf) ?? []);
    if (offset > 0) return { items, summary: null };

    // One pass gives the genre counts, the total and the sample behind the estimate.
    const everyGenre = whereOf({ ...filters, genres: [] }, asOf, saved);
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

  /** Every match, one at a time, for exports of any length. */
  *export({ filters, sort }: ExplorerState, saved: string[]): Generator<Game> {
    const asOf = this.asOf();
    const where = whereOf(filters, asOf, saved);
    const order = orderOf(sort, filters.q, asOf);
    // The list of ids is fixed up front, so games collected meanwhile cannot shift the rows.
    const ids = this.db
      .prepare(`SELECT appId FROM games WHERE ${where.text} ORDER BY ${order.text}`)
      .all(...where.params, ...order.params) as { appId: string }[];
    for (const { appId } of ids) {
      const game = this.getGame(appId, asOf);
      if (game) yield game;
    }
  }
}
