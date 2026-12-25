import { getAdapter, isValidAppId } from '@/lib/adapters';

export async function GET(_request: Request, { params }: { params: Promise<{ appId: string }> }) {
  const { appId } = await params;
  if (!isValidAppId(appId)) return Response.json({ games: [] });
  try {
    return Response.json({ games: await (await getAdapter()).getSimilar(appId) });
  } catch (error) {
    console.error(`Similar games failed for ${appId}:`, error);
    return Response.json({ games: [] });
  }
}
