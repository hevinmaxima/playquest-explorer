import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { createGunzip } from 'node:zlib';
import { completeGame } from '../growth.ts';
import { toGenre } from '../normalize.ts';
import type { Game } from '../types.ts';
import type { Library } from './library.ts';

/**
 * Reads a published list of apps (tab or comma separated, optionally .gz or .xz) into the library.
 * Made for AppGoblin's free exports, but any file with an app id and a category column works.
 * Games get the facts from the list until the collector has read their page. Everything else is only
 * remembered as "not a game", so the collector can leave it for last.
 */
export interface ImportProgress {
  name: string;
  rows: number;
  games: number;
  others: number;
  finished: boolean;
  /** Why it failed, in words for the user. */
  problem: string | null;
  updatedAt: number;
}

const HEADERS: Record<string, readonly string[]> = {
  store: ['store'],
  id: ['store_id', 'app_id', 'appid', 'package_name', 'package', 'app id'],
  category: ['app_category', 'category', 'genre', 'genre_id', 'genreid'],
  title: ['app_name', 'title', 'name', 'app name'],
  developer: ['developer_name', 'developer_id', 'developer', 'developer id'],
  price: ['price'],
  ads: ['ad_supported', 'ad supported'],
  iap: ['in_app_purchases', 'in app purchases'],
  installs: ['total_installs', 'installs', 'minimum installs'],
  ratings: ['total_ratings', 'rating_count', 'rating count'],
  rating: ['rating'],
  updated: ['store_last_updated', 'last updated'],
  released: ['release_date', 'released'],
  asOf: ['appgoblin_updated_at', 'scraped time'],
};
type Column = keyof typeof HEADERS;

const ANDROID = new Set(['google', 'android', 'google play', 'play']);
const APP_ID = /^[a-z]\w*(\.\w+)+$/i;

/** Splits one line; quotes only matter in comma separated files. */
export function splitLine(line: string, separator: string): string[] {
  if (separator === '\t' || !line.includes('"')) return line.split(separator);
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (quoted && c === '"' && line[i + 1] === '"') cell += line[++i];
    else if (c === '"') quoted = !quoted;
    else if (c === separator && !quoted) {
      cells.push(cell);
      cell = '';
    } else cell += c;
  }
  return [...cells, cell];
}

/** Google shows milestones, lists often hold exact numbers: 12,345 becomes 10,000. */
export function toMilestone(installs: number): number {
  if (!(installs >= 1)) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(installs));
  return installs >= 5 * magnitude ? 5 * magnitude : magnitude;
}

const isoDay = (value: string) => /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0] ?? null;
const isTrue = (value: string) => /^(true|t|1|yes)$/i.test(value);

export type Row = { appId: string; game: Game | null; isGame: boolean };

/** Returns null when the first line does not name the columns that are needed. */
export function rowReader(header: string): ((line: string) => Row | null) | null {
  const separator = header.includes('\t') ? '\t' : ',';
  const names = splitLine(header.replace(/^\uFEFF/, ''), separator).map((n) => n.trim().toLowerCase());
  const at = Object.fromEntries(
    Object.entries(HEADERS).map(([key, options]) => [key, options.map((o) => names.indexOf(o)).find((i) => i >= 0) ?? -1]),
  ) as Record<Column, number>;
  if (at.id! < 0 || at.category! < 0) return null;

  return (line) => {
    const cells = splitLine(line, separator);
    const get = (column: Column) => cells[at[column]!]?.trim() ?? '';
    const appId = get('id');
    if (!APP_ID.test(appId) || (at.store! >= 0 && !ANDROID.has(get('store').toLowerCase()))) return null;
    const category = get('category');
    if (!category) return null;
    const genre = /^game_/i.test(category) ? toGenre(category.toUpperCase()) : null;
    if (!genre) return { appId, game: null, isGame: /^games?$/i.test(category) };

    const title = get('title');
    const rating = Number(get('rating'));
    const developer = get('developer');
    if (!title) return { appId, game: null, isGame: true };
    const installs = Number(get('installs'));
    const listedOn = isoDay(get('asOf')) ?? new Date().toISOString().slice(0, 10);
    // A round milestone says nothing about the exact number.
    const exact = installs > toMilestone(installs) ? Math.round(installs) : null;
    return {
      appId,
      isGame: true,
      game: completeGame({
        appId,
        title,
        summary: '',
        // Some lists only have a number here, which would mean nothing to a reader.
        developer: /^[\d.]*$/.test(developer) ? '' : decodeURIComponentSafe(developer.replaceAll('+', ' ')),
        icon: '',
        genre,
        tags: [],
        rating: rating >= 1 && rating <= 5 ? Math.round(rating * 10) / 10 : null,
        ratingCount: Math.round(Number(get('ratings'))) || 0,
        oneStarPct: null,
        installs: toMilestone(installs),
        price: Number(get('price')) || 0,
        originalPrice: null,
        currency: 'USD',
        hasAds: isTrue(get('ads')),
        hasIap: isTrue(get('iap')),
        iapRange: null,
        playPass: false,
        offline: false,
        multiplayer: false,
        controller: false,
        editorsChoice: false,
        released: isoDay(get('released')),
        updated: isoDay(get('updated')),
        sizeMb: null,
        contentRating: 'Unrated',
        listedOn,
      }, exact, listedOn),
    };
  };
}

function decodeURIComponentSafe(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

async function openFile(file: string): Promise<Readable> {
  const raw = createReadStream(file);
  if (/\.gz$/i.test(file)) return raw.pipe(createGunzip());
  if (/\.xz$/i.test(file)) {
    const { XzReadableStream } = (await import('xz-decompress')).default;
    const web = Readable.toWeb(raw) as unknown as ReadableStream<Uint8Array>;
    return Readable.fromWeb(new XzReadableStream(web) as unknown as Parameters<typeof Readable.fromWeb>[0]);
  }
  return raw;
}

/** Splits at line feeds only. Node's readline also splits at rarer characters that occur in app names. */
async function* linesOf(input: Readable): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let rest = '';
  for await (const chunk of input) {
    const lines = (rest + decoder.decode(chunk as Uint8Array, { stream: true })).split('\n');
    rest = lines.pop()!;
    for (const line of lines) yield line.endsWith('\r') ? line.slice(0, -1) : line;
  }
  if (rest) yield rest;
}

const BATCH = 4000;

export async function importList(
  library: Library,
  file: string,
  /** The list's prices are US prices, so other countries only take over which apps are games. */
  { name, withFacts, onProgress }: { name: string; withFacts: boolean; onProgress?: (p: ImportProgress) => void },
): Promise<ImportProgress> {
  const progress: ImportProgress = { name, rows: 0, games: 0, others: 0, finished: false, problem: null, updatedAt: 0 };
  const report = () => {
    progress.updatedAt = Date.now();
    onProgress?.({ ...progress });
  };
  report();
  let batch: Row[] = [];
  const flush = async () => {
    library.saveListed(batch, withFacts);
    batch = [];
    report();
    // Lets the page and the collector write in between.
    await new Promise((resolve) => setTimeout(resolve, 5));
  };
  try {
    const input = await openFile(file);
    let read: ReturnType<typeof rowReader> | undefined;
    for await (const line of linesOf(input)) {
      if (read === undefined) {
        read = rowReader(line);
        if (!read) throw new Error('This file has no columns for app id and category.');
        continue;
      }
      if (!line) continue;
      progress.rows++;
      const row = read!(line);
      if (!row) continue;
      if (row.isGame) progress.games++;
      else progress.others++;
      batch.push(row);
      if (batch.length >= BATCH) await flush();
    }
    await flush();
    if (progress.games === 0) throw new Error('No Android games were found in this file.');
  } catch (error) {
    progress.problem = error instanceof Error ? error.message : String(error);
  }
  progress.finished = true;
  report();
  return progress;
}
