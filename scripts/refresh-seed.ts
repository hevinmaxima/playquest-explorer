/**
 * Maintainers only: rebuilds the library that ships with the app (US store). Takes a few minutes.
 *   npm run seed:refresh
 * Everyone else can use "Update now" in Settings, which keeps its own copy.
 */
import { writeFile } from 'node:fs/promises';
import { buildSnapshot } from '../lib/snapshot.ts';

const { asOf, games, details } = await buildSnapshot({ lang: 'en', country: 'us' }, [], (done, total) => {
  if (done % 500 === 0) console.log(`${done} of ${total}`);
});
const dir = new URL('../data/', import.meta.url);
await writeFile(new URL('catalog.json', dir), JSON.stringify({ asOf, games }));
await writeFile(new URL('details.json', dir), JSON.stringify(details));
console.log(`Saved ${games.length} games.`);
