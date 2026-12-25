import { getAdapter, isValidAppId } from '@/lib/adapters';
import type { RelatedGames } from '@/lib/types';

export async function GET(_request: Request, { params }: { params: Promise<{ appId: string }> }) {
  const { appId } = await params;
  const nothing: RelatedGames = { gameplay: [], ecosystem: [], fairer: [], studio: [] };
  if (!isValidAppId(appId)) return Response.json(nothing);
  try {
    return Response.json(await (await getAdapter()).getRelated(appId));
  } catch (error) {
    console.error(`Similar games failed for ${appId}:`, error);
    return Response.json(nothing);
  }
}
