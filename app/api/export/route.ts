import { getAdapter, isValidAppId } from '@/lib/adapters';
import { toCsv } from '@/lib/csv';
import { parseState } from '@/lib/url-state';

/** Downloads everything that matches the current filters as a spreadsheet. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const saved = (params.get('ids') ?? '').split(',').filter(isValidAppId);
  const rows = toCsv(await (await getAdapter()).all(parseState(params), saved));
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      let chunk = '';
      for (let i = 0; i < 500; i++) {
        const next = rows.next();
        if (next.done) {
          if (chunk) controller.enqueue(encoder.encode(chunk));
          return controller.close();
        }
        chunk += next.value;
      }
      controller.enqueue(encoder.encode(chunk));
    },
  });
  const day = new Date().toISOString().slice(0, 10);
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="playquest-games-${day}.csv"`,
    },
  });
}
