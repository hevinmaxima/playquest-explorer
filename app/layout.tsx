import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/geist';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'PlayQuest Explorer', template: '%s · PlayQuest Explorer' },
  description: 'Find Android games by rating, installs, price, size, offline play and more.',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f7f5' },
    { media: '(prefers-color-scheme: dark)', color: '#0e1417' },
  ],
};

// Runs before first paint so a dark-theme visitor never sees a white flash.
const applyTheme = `try{if(localStorage.getItem('playquest:theme')==='dark')document.documentElement.classList.add('dark')}catch{}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: applyTheme }} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
