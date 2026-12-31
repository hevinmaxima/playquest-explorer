import { getAdapter } from '@/lib/adapters';
import { RADAR_DAYS } from '@/lib/radar';
import { GENRES } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const days = RADAR_DAYS.find((d) => String(d) === params.get('days')) ?? 30;
  const genre = GENRES.find((g) => g.id === params.get('genre'))?.id ?? null;
  try {
    return Response.json(await (await getAdapter()).radar({ days, genre }));
  } catch (error) {
    console.error('The radar failed:', error);
    return Response.json({ error: 'The new games are unavailable right now.' }, { status: 502 });
  }
}
