import type { Metadata } from 'next';
import { getAdapter, isValidAppId } from '@/lib/adapters';

interface Props {
  params: Promise<{ appId: string }>;
}

/** Gives shared links a proper title and preview image. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { appId } = await params;
  if (!isValidAppId(appId)) return { title: 'Game not found' };
  const game = await (await getAdapter()).getGame(appId).catch(() => null);
  if (!game) return { title: 'Game not found' };
  return {
    title: game.title,
    description: game.summary,
    openGraph: { title: game.title, description: game.summary, images: [game.icon] },
  };
}

/** The detail sheet itself is rendered by the shared layout, based on the URL. */
export default function GamePage() {
  return null;
}
