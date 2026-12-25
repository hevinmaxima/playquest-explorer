import next from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const config = [
  { ignores: ['.next/**', '.node/**', 'next-env.d.ts'] },
  ...next,
  ...typescript,
  // Store artwork is already resized by Google's image CDN.
  { rules: { '@next/next/no-img-element': 'off' } },
];

export default config;
