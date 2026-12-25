/**
 * Imports a list of apps in its own process, so that the page stays quick.
 * Started by lib/server/import.ts:  node scripts/import-list.ts <database> <country> <file> <name>
 */
import { importList } from '../lib/library/import.ts';
import { Library } from '../lib/library/library.ts';

const [database, country, file, name] = process.argv.slice(2);
if (!database || !country || !file) throw new Error('Usage: import-list.ts <database> <country> <file> <name>');
process.on('disconnect', () => process.exit(0));

const library = new Library(database);
const result = await importList(library, file, {
  name: name ?? file,
  withFacts: country === 'us',
  onProgress: (progress) => library.setMeta('import', progress),
});
library.close();
process.exit(result.problem ? 1 : 0);
