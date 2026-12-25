import { getAdapter } from '@/lib/adapters';

/** Looks for more games on Google Play and adds them, so that the next query includes them. */
export async function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 100);
  if (query.length < 2) return Response.json({ added: 0 });
  try {
    return Response.json({ added: await (await getAdapter()).search(query) });
  } catch (error) {
    console.error('Search request failed:', error);
    return Response.json({ error: 'Search is unavailable right now.' }, { status: 502 });
  }
}
