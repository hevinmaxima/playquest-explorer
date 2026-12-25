import { genreLabel, playStoreUrl } from './format.ts';
import type { Game } from './types.ts';

const yesNo = (b: boolean) => (b ? 'Yes' : 'No');

const COLUMNS: [string, (g: Game) => string | number | null][] = [
  ['Title', (g) => g.title],
  ['Developer', (g) => g.developer],
  ['Genre', (g) => genreLabel(g.genre)],
  ['Rating', (g) => g.rating],
  ['Number of ratings', (g) => g.ratingCount],
  ['Downloads (at least)', (g) => g.installs],
  ['Price', (g) => g.price],
  ['Regular price', (g) => g.originalPrice],
  ['Currency', (g) => g.currency],
  ['Released', (g) => g.released],
  ['Last updated', (g) => g.updated],
  ['Ads', (g) => yesNo(g.hasAds)],
  ['In-app purchases', (g) => yesNo(g.hasIap)],
  ['In-app price range', (g) => g.iapRange],
  ['Play Pass', (g) => yesNo(g.playPass)],
  ['Offline', (g) => yesNo(g.offline)],
  ['Multiplayer', (g) => yesNo(g.multiplayer)],
  ['Controller', (g) => yesNo(g.controller)],
  ['Content rating', (g) => g.contentRating],
  ['Tags', (g) => g.tags.join(', ')],
  ['Data from', (g) => (g.listedOn ? `List of ${g.listedOn}` : 'Google Play')],
  ['App ID', (g) => g.appId],
  ['Link', (g) => playStoreUrl(g.appId)],
];

/** Text that starts like a formula is quoted, because spreadsheets would otherwise run it. */
function cell(value: string | number | null): string {
  if (value === null) return '';
  if (typeof value === 'number') return String(value);
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function* toCsv(games: Iterable<Game>): Generator<string> {
  // The mark at the start tells Excel that the file is UTF-8.
  yield `\uFEFF${COLUMNS.map(([name]) => cell(name)).join(',')}\r\n`;
  for (const g of games) yield `${COLUMNS.map(([, read]) => cell(read(g))).join(',')}\r\n`;
}
