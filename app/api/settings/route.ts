import { getAdapter, usesLibrary } from '@/lib/adapters';
import { usedToday } from '@/lib/library/budget';
import { listNote, listStatus } from '@/lib/library/list-pass';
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
      usedToday: 0,
      list: null,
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
    usedToday: usedToday(library, Date.now()),
    list: listStatus(library),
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
  const body: unknown = await request.json().catch(() => null);
  const change = cleanSettings(body);
  await saveSettings(change);
  // Counts for the present pass only, so it is a note in the library rather than a setting.
  const free = (body as { freeList?: unknown } | null)?.freeList;
  if (typeof free === 'boolean') {
    const library = await getLibrary();
    library.setMeta('freeList', free ? listNote(library).completed : null);
  }
  await importBundledList();
  await syncCollector(change.collecting === true);
  return Response.json(await status());
}
