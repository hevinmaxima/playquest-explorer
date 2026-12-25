import type { Game, MonetizationTier } from './types.ts';

/** Roughly what one dollar buys. Only used to tell a small purchase from a large one, never shown. */
const PER_DOLLAR: Record<string, number> = {
  USD: 1, AUD: 1.5, BRL: 5.5, CAD: 1.4, EUR: 0.9, INR: 86, IDR: 16_300, JPY: 150, MXN: 19, PLN: 3.8, SGD: 1.3,
  ZAR: 18, KRW: 1400, TRY: 42, AED: 3.7, GBP: 0.77,
};

/** From here on, purchases usually are gem packs or gacha pulls rather than a simple unlock. */
export const HEAVY_CEILING = 50;
/** Up to here, they usually are a one-time unlock such as removing ads. */
export const SMALL_CEILING = 5;

type Money = Pick<Game, 'price' | 'currency' | 'hasAds' | 'hasIap' | 'iapRange'>;

/** The most expensive single purchase in the store's own currency, e.g. 99.99 for "$0.99 – $99.99". */
export function iapCeiling(iapRange: string | null | undefined): number | null {
  const amounts = iapRange?.match(/\d[\d.,]*/g);
  if (!amounts) return null;
  // The store is always read in English: commas group thousands and the dot is the decimal sign.
  const highest = Math.max(...amounts.map((a) => Number(a.replaceAll(',', '').replace(/\.$/, ''))));
  return Number.isFinite(highest) ? highest : null;
}

/** 0 without purchases, null when there are some but Google shows no price range. */
export function ceilingInDollars(g: Pick<Money, 'currency' | 'hasIap' | 'iapRange'>): number | null {
  if (!g.hasIap) return 0;
  const ceiling = iapCeiling(g.iapRange);
  return ceiling === null ? null : ceiling / (PER_DOLLAR[g.currency] ?? 1);
}

export function monetizationTierOf(g: Money): MonetizationTier {
  if ((ceilingInDollars(g) ?? 0) >= HEAVY_CEILING * 0.98) return 'Heavy Live-Ops / High IAP Ceiling';
  if (g.price > 0) return 'Premium One-Time';
  if (g.hasIap) return g.hasAds ? 'Hybrid (Ads + IAP)' : 'Free with Light IAP';
  return g.hasAds ? 'Ad-Supported Free' : 'Completely Free';
}

export const TIER_INFO: Record<MonetizationTier, { short: string; explanation: string }> = {
  'Completely Free': { short: 'Free', explanation: 'No price, no ads and nothing to buy.' },
  'Premium One-Time': { short: 'Premium', explanation: 'You pay once to download it. Any extras are small.' },
  'Ad-Supported Free': { short: 'Ads only', explanation: 'Free to play and paid for by adverts, with nothing to buy.' },
  'Free with Light IAP': { short: 'Light IAP', explanation: 'Free without ads, with optional purchases that stay below about $50 each.' },
  'Hybrid (Ads + IAP)': { short: 'Hybrid', explanation: 'Free, and earns from both adverts and purchases below about $50 each.' },
  'Heavy Live-Ops / High IAP Ceiling': {
    short: 'Heavy IAP',
    explanation: 'Sells items for $50 or more, which usually means recurring gem packs, passes or gacha pulls.',
  },
};

/** Says in words what the most expensive purchase suggests. */
export function ceilingExplanation(g: Money): string {
  if (!g.hasIap) return 'Nothing is sold inside the game.';
  const ceiling = ceilingInDollars(g);
  if (ceiling === null) return 'The game sells items, but Google Play does not list their prices.';
  if (ceiling <= SMALL_CEILING) return 'A low ceiling like this is usually a simple unlock, such as removing ads.';
  if (ceiling < HEAVY_CEILING * 0.98) return 'A mid-range ceiling is typical for content packs, passes or currency bundles.';
  return 'A ceiling this high typically means recurring gem packs or gacha systems aimed at big spenders.';
}
