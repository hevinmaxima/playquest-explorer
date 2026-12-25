'use client';

import clsx from 'clsx';
import { useState } from 'react';
import { sizedImage } from '@/lib/format';

/** App icon that falls back to the game's initial when the artwork cannot load. */
export function GameIcon({ src, title, className }: { src: string; title: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const shape = clsx('shrink-0 rounded-[22%]', className);
  if (failed || !src)
    return (
      <span aria-hidden className={clsx(shape, 'grid place-items-center bg-accent-soft font-display text-2xl font-bold text-accent')}>
        {title.charAt(0)}
      </span>
    );
  return (
    <img
      src={sizedImage(src, 's192')}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={clsx(shape, 'bg-raised object-cover')}
    />
  );
}
