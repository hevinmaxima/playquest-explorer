import { collectorStatus, syncCollector } from '@/lib/server/collector';
import { importBundledList, importStatus } from '@/lib/server/import';
import { getLibrary } from '@/lib/server/library';
import { forbidden, getSettings, isEditable, isTrusted, saveSettings } from '@/lib/server/settings';
import { cleanSettings, GAMES_IN_STORE, type AppStatus } from '@/lib/settings';

export const dynamic = 'force-dynamic';

async function status(): Promise<AppStatus> {
  const [settings, library] = await Promise.all([getSettings(), getLibrary()]);
  return {
    editable: isEditable() && process.env.DATA_MODE !== 'live',
    settings,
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
  if (process.env.DATA_MODE !== 'live') {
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
