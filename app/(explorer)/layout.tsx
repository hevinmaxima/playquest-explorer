import type { ReactNode } from 'react';
import { Explorer } from '@/components/explorer/Explorer';

/**
 * The explorer lives in the layout so that it stays mounted, with scroll position and filters
 * intact, while the URL moves between "/" and "/game/[appId]".
 */
export default function ExplorerLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Explorer />
      {children}
    </>
  );
}
