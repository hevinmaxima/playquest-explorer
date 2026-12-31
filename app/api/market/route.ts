import { getAdapter } from '@/lib/adapters';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const by = new URL(request.url).searchParams.get('by') === 'style' ? 'style' : 'genre';
  try {
    return Response.json(await (await getAdapter()).market(by));
  } catch (error) {
    console.error('The market overview failed:', error);
    return Response.json({ error: 'The market overview is unavailable right now.' }, { status: 502 });
  }
}
