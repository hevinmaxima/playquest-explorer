import { getAdapter, usesLibrary } from '@/lib/adapters';
import { collectorStatus, syncCollector } from '@/lib/server/collector';
import { importBundledList, importStatus } from '@/lib/server/import';
import { getLibrary } from '@/lib/server/library';
import { forbidden, getSettings, isEditable, isTrusted, saveSettings } from '@/lib/server/settings';
import { cleanSettings, GAMES_IN_STORE, type AppStatus } from '@/lib/settings';

export const dynamic = 'force-dynamic';

async function status(): Promise<AppStatus> {
  const [settings, catalog] = await Promise.all([getSettings(), getAdapter().then((adapter) => adapter.status())]);
  if (!usesLibrary())
    return {
      editable: false,
      settings: { ...settings, country: catalog.country },
      catalog,
      librarySize: catalog.games,
      listedSize: 0,
      storeSize: GAMES_IN_STORE,
      asOf: catalog.updatedAt ?? '',
      collector: null,
      collectorFailed: false,
      listImport: null,
    };
  const library = await getLibrary();
  return {
    editable: isEditable(),
    settings,
    catalog,
    librarySize: library.size(),
    listedSize: library.listedGames(),
    listImport: await importStatus(),
    storeSize: library.estimate(library.sampledGames(), library.size()) ?? GAMES_IN_STORE,
    asOf: library.asOf(),
    ...(await collectorStatus()),
  };
}

export async function GET() {
  // Opening the page is enough to carry on collecting after a restart.
  if (usesLibrary()) {
    await importBundledList();
    await syncCollector();
  }
  return Response.json(await status());
}

export async function POST(request: Request) {
  if (!isTrusted(request)) return forbidden();
  const change = cleanSettings(await request.json().catch(() => null));
  await saveSettings(change);
  await importBundledList();
  await syncCollector(change.collecting === true);
  return Response.json(await status());
}
