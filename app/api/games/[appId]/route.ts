import { getAdapter, isValidAppId } from '@/lib/adapters';

export async function GET(_request: Request, { params }: { params: Promise<{ appId: string }> }) {
  const { appId } = await params;
  const notFound = () => Response.json({ error: 'Game not found.' }, { status: 404 });
  if (!isValidAppId(appId)) return notFound();
  try {
    const game = await (await getAdapter()).getGame(appId);
    return game ? Response.json(game) : notFound();
  } catch (error) {
    console.error(`Detail request failed for ${appId}:`, error);
    return Response.json({ error: 'This game is unavailable right now.' }, { status: 502 });
  }
}
