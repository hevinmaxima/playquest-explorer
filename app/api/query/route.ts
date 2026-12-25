import { getAdapter, isValidAppId } from '@/lib/adapters';
import { parseState } from '@/lib/url-state';

export const maxDuration = 60;

/** Only reads. It is a POST because the list of bookmarks can be too long for a URL. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { query?: unknown; offset?: unknown; saved?: unknown };
  const query = typeof body.query === 'string' ? body.query.slice(0, 2000) : '';
  const offset = Number.isInteger(body.offset) && (body.offset as number) > 0 ? (body.offset as number) : 0;
  const saved = Array.isArray(body.saved)
    ? body.saved.filter((id): id is string => typeof id === 'string' && isValidAppId(id)).slice(0, 5000)
    : [];
  try {
    const adapter = await getAdapter();
    return Response.json(await adapter.query(parseState(new URLSearchParams(query)), saved, offset));
  } catch (error) {
    console.error('Query failed:', error);
    return Response.json({ error: 'The games are unavailable right now.' }, { status: 502 });
  }
}
