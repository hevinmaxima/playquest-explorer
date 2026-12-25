import { GENRES, type Game, type Genre } from './types.ts';

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const full = new Intl.NumberFormat('en-US');

export const formatCompact = (n: number) => compact.format(n);
export const formatNumber = (n: number) => full.format(n);
/** Two significant digits, for estimates that are not more precise than that. */
export const formatRough = (n: number) => full.format(Number(n.toPrecision(2)));
/** "+84K", "−12", "0" */
export const formatChange = (n: number) => (n > 0 ? `+${compact.format(n)}` : n < 0 ? `−${compact.format(-n)}` : '0');
export const formatPercent = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${full.format(Number(Math.abs(n).toFixed(Math.abs(n) >= 100 ? 0 : 1)))}%`;

/** "4 hours ago" */
export function formatAgo(iso: string, now: number) {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  const [count, unit] = minutes < 1 ? [0, 'minute'] : minutes < 60 ? [minutes, 'minute'] : minutes < 1440 ? [Math.round(minutes / 60), 'hour'] : [Math.round(minutes / 1440), 'day'];
  return count === 0 ? 'just now' : `${count} ${unit}${count === 1 ? '' : 's'} ago`;
}

export const formatInstalls = (n: number) => (n > 0 ? `${compact.format(n)}+` : 'Not listed');
export const formatRating = (r: number | null) => (r === null ? 'New' : r.toFixed(1));

export function formatPrice(price: number, currency = 'USD') {
  if (price === 0) return 'Free';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    // "¥1,490" and "₹479", but still "$4.99".
    trailingZeroDisplay: price >= 100 ? 'stripIfInteger' : 'auto',
  }).format(price);
}

export function formatSize(mb: number | null) {
  if (mb === null) return 'Not listed';
  return mb >= 1000 ? `≈ ${(mb / 1000).toFixed(1).replace(/\.0$/, '')} GB` : `≈ ${mb} MB`;
}

export function formatDate(iso: string | null) {
  if (!iso) return 'Not listed';
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export const formatMonth = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', timeZone: 'UTC' });

const GENRE_LABEL = Object.fromEntries(GENRES.map((g) => [g.id, g.label])) as Record<Genre, string>;
export const genreLabel = (g: Genre) => GENRE_LABEL[g];
/** Short form for tight spots such as card badges. */
export const genreShort = (g: Genre) => (g === 'ROLE_PLAYING' ? 'RPG' : GENRE_LABEL[g]);

export const isOnSale = (g: Game) => g.originalPrice !== null;
export const discountPercent = (g: Game) =>
  g.originalPrice ? Math.round((1 - g.price / g.originalPrice) * 100) : 0;

export function monetizationSummary(g: Game) {
  const parts = [formatPrice(g.price, g.currency), g.hasAds ? 'Contains ads' : 'No ads'];
  parts.push(g.hasIap ? `IAP${g.iapRange ? ` ${g.iapRange}` : ''}` : 'No IAP');
  return parts.join(' • ');
}

export const playStoreUrl = (appId: string) =>
  `https://play.google.com/store/apps/details?id=${encodeURIComponent(appId)}`;

/** Google's image CDN resizes on request, which keeps cards light. */
export function sizedImage(url: string, params: string) {
  return /^https:\/\/play-lh\.googleusercontent\.com\/[^=]+$/.test(url) ? `${url}=${params}` : url;
}
