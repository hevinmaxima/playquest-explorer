import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const config: NextConfig = {
  // Runs as plain Node code, so keep it out of the server bundle.
  serverExternalPackages: ['google-play-scraper'],
  // Stops Next.js from picking up unrelated lockfiles in parent folders.
  turbopack: { root: fileURLToPath(new URL('.', import.meta.url)) },
};

export default config;
