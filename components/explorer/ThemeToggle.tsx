'use client';

import { Moon, Sun } from 'lucide-react';
import { iconButton } from '../ui/Message';

export function ThemeToggle() {
  const toggle = () => {
    const dark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem('playquest:theme', dark ? 'dark' : 'light');
    } catch {
      // Storage is blocked; the choice lasts until reload.
    }
  };
  return (
    <button type="button" onClick={toggle} aria-label="Switch between light and dark theme" className={iconButton}>
      <Moon aria-hidden className="size-5 dark:hidden" />
      <Sun aria-hidden className="hidden size-5 dark:block" />
    </button>
  );
}
