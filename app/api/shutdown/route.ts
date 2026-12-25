import { stopCollector } from '@/lib/server/collector';
import { stopImport } from '@/lib/server/import';
import { forbidden, isTrusted } from '@/lib/server/settings';

/** Lets the page stop the hidden server that the launcher started. */
export async function POST(request: Request) {
  if (!isTrusted(request)) return forbidden();
  stopImport();
  await stopCollector();
  setTimeout(() => process.exit(0), 300);
  return new Response(null, { status: 202 });
}
