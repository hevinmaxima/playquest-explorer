import { importUpload } from '@/lib/server/import';
import { forbidden, isTrusted } from '@/lib/server/settings';

const PROBLEMS = {
  busy: 'Another list is still being imported.',
  unsupported: 'Choose a .tsv or .csv file, or one of those packed as .gz or .xz.',
  'too-big': 'This file is larger than 2 GB.',
};

/** Receives a list of apps as the request body. */
export async function POST(request: Request) {
  if (!isTrusted(request)) return forbidden();
  const name = new URL(request.url).searchParams.get('name') ?? '';
  if (!request.body) return Response.json({ error: 'The file is empty.' }, { status: 400 });
  try {
    const result = await importUpload(name, request.body);
    if (result === 'started') return new Response(null, { status: 202 });
    return Response.json({ error: PROBLEMS[result] }, { status: 400 });
  } catch (error) {
    console.error('Import failed:', error);
    return Response.json({ error: 'The file could not be saved.' }, { status: 500 });
  }
}
