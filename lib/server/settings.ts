import { cleanSettings, type Settings } from '../settings';
import { readJson, writeJson } from './store';

const FILE = 'settings.json';

/** Choices made on the page win over .env.local, which wins over the defaults. */
export async function getSettings(): Promise<Settings> {
  return {
    country: 'us',
    collecting: false,
    speed: 'normal',
    dailyGb: 5,
    ...cleanSettings({ country: process.env.PLAY_COUNTRY?.toLowerCase() }),
    ...(isEditable() ? cleanSettings(await readJson(FILE)) : {}),
  };
}

export async function saveSettings(change: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...change };
  await writeJson(FILE, next);
  return next;
}

/** Settings can only be changed on a personal copy, never on a deployed site. */
export const isEditable = () => process.env.PLAYQUEST_LOCAL === '1' || process.env.NODE_ENV === 'development';

/**
 * Guards every request that changes something. Other websites open in the same browser can reach
 * localhost too, so the request must come from our own page.
 */
export function isTrusted(request: Request): boolean {
  if (!isEditable()) return false;
  const host = request.headers.get('host') ?? '';
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return false;
  const origin = request.headers.get('origin');
  if (origin !== null && origin !== `http://${host}`) return false;
  const site = request.headers.get('sec-fetch-site');
  return site === null || site === 'same-origin';
}

export const forbidden = () => Response.json({ error: 'Not allowed.' }, { status: 403 });
