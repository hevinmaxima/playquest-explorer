import { getAdapter, isValidAppId } from '@/lib/adapters';

export const maxDuration = 60;

/** A shared cache (such as Vercel's) then answers for a day, so Google is asked once per game. */
const FOR_A_DAY = 'public, max-age=0, s-maxage=86400, stale-while-revalidate=86400';

/**
 * The on-demand inspector: recent reviews and what they mention, permissions, similar games and
 * other games by the studio. Requested only when somebody opens a game.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ appId: string }> }) {
  const { appId } = await params;
  const headers = { 'Cache-Control': 'no-store' };
  const notFound = () => Response.json({ error: 'Game not found.' }, { status: 404, headers });
  if (!isValidAppId(appId)) return notFound();
  try {
    const found = await (await getAdapter()).inspect(appId);
    if (!found) return notFound();
    // Demo figures and half-finished answers must not stick around.
    const complete = found.source === 'live' && !found.partial;
    return Response.json(found, { headers: { 'Cache-Control': complete ? FOR_A_DAY : 'no-store' } });
  } catch (error) {
    console.error(`Inspection failed for ${appId}:`, error);
    return Response.json({ error: 'This game is unavailable right now.' }, { status: 502, headers });
  }
}
