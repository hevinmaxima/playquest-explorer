import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { SEED_IDS } from '@/data/seed-ids';
import { DEFAULT_FILTERS, filterGames, GAINS, INSTALL_STEPS, RATING_TIERS, RELEASED, SIZE_TIERS, SURGES, UPDATED, type Filters } from '@/lib/filters';
import { INSIGHT_IDS } from '@/lib/insights';
import { htmlToText, toGame, toInitials, type RawApp } from '@/lib/normalize';
import { PRESETS } from '@/lib/presets';
import { seedGames, type SeedFile } from '@/lib/seed';
import { similarGames } from '@/lib/similar';
import { CONTENT_RATINGS, GENRES, MONETIZATION_TIERS, type GameDetail } from '@/lib/types';

const read = (name: string) => JSON.parse(readFileSync(`data/${name}`, 'utf8'));
const file = read('catalog.json') as SeedFile;
const catalog = { asOf: file.asOf, games: seedGames(file) };
const details = read('details.json') as Record<string, GameDetail>;
const count = (f: Partial<Filters>) =>
  filterGames(catalog.games, { ...DEFAULT_FILTERS, ...f }, { asOf: catalog.asOf, saved: new Set() }).length;

describe('bundled snapshot', () => {
  it('is large, unique and has full details for the hand-picked games', () => {
    expect(catalog.games.length).toBeGreaterThanOrEqual(4000);
    expect(new Set(catalog.games.map((g) => g.appId)).size).toBe(catalog.games.length);
    const byId = new Map(file.games.map((g) => [g.appId, g]));
    expect(Object.keys(details).length).toBeGreaterThan(SEED_IDS.length * 0.95);
    for (const d of Object.values(details)) expect(d).toMatchObject(byId.get(d.appId)!);
  });

  it('gives every filter option at least one result', () => {
    const options: Partial<Filters>[] = [
      ...GENRES.map((g) => ({ genres: [g.id] })),
      ...RATING_TIERS.map((t) => ({ ratingTiers: [t.id] })),
      ...INSTALL_STEPS.map((installsMin) => ({ installsMin })),
      ...(['free', 'paid', 'sale'] as const).map((priceType) => ({ priceType })),
      ...RELEASED.map((r) => ({ released: r.id })),
      ...UPDATED.map((u) => ({ updated: u.id })),
      ...SIZE_TIERS.map((s) => ({ sizes: [s.id] })),
      ...CONTENT_RATINGS.map((c) => ({ contentRatings: [c] })),
      ...(['noAds', 'noIap', 'playPass', 'offline', 'multiplayer', 'controller', 'editorsChoice', 'viral', 'breakout'] as const).map((k) => ({ [k]: true })),
      ...GAINS.map((x) => ({ gain: x.id })),
      ...SURGES.map((x) => ({ surge: x.id })),
      ...MONETIZATION_TIERS.map((t) => ({ tiers: [t] })),
      ...PRESETS.map((p) => p.patch).filter((patch) => !INSIGHT_IDS.some((id) => id in patch)),
    ];
    for (const o of options) expect(count(o), JSON.stringify(o)).toBeGreaterThan(0);
  });

  it('never judges a game by simulated growth', () => {
    for (const id of INSIGHT_IDS) expect(count({ [id]: true }), id).toBe(0);
  });

  it('offers at least four similar games everywhere', () => {
    for (const g of catalog.games.slice(0, 300)) expect(similarGames(g, catalog.games).length, g.title).toBeGreaterThanOrEqual(4);
  });

  it('never stores full reviewer names', () => {
    for (const d of Object.values(details))
      for (const r of d.reviews) expect(r.author).toMatch(/^(Google user|\P{Ll}+\.)$/u);
  });
});

describe('normaliser', () => {
  const raw = (over: Partial<RawApp>): RawApp => ({ appId: 'com.x.y', title: 'T', developer: 'D', icon: '', genreId: 'GAME_WORD', ...over });

  it('rejects apps that are not games', () => {
    expect(toGame(raw({ genreId: 'PRODUCTIVITY' }))).toBeNull();
  });

  it('reads features from text without falling for negations', () => {
    expect(toGame(raw({ description: 'Play offline anywhere!' }))!.offline).toBe(true);
    expect(toGame(raw({ description: 'This game cannot be played offline.' }))!.offline).toBe(false);
    expect(toGame(raw({ description: 'Play offline? No. An internet connection is required.' }))!.offline).toBe(false);
    expect(toGame(raw({ description: 'There is no multiplayer mode.' }))!.multiplayer).toBe(false);
    expect(toGame(raw({ description: 'Full controller support.' }))!.controller).toBe(true);
  });

  it('keeps release days stable and only reports real discounts', () => {
    const g = toGame(raw({ released: 'Jun 15, 2018', price: 5, originalPrice: 5 }))!;
    expect(g.released).toBe('2018-06-15');
    expect(g.originalPrice).toBeNull();
  });

  it('turns changelog markup into plain text', () => {
    expect(htmlToText('A &amp; B<br><b>C</b><script>x</script>')).toBe('A & B\nCx');
  });

  it('reduces names to initials', () => {
    expect(toInitials('Ada Mary Lovelace')).toBe('A. L.');
    expect(toInitials('A Google user')).toBe('Google user');
    expect(toInitials('🎮')).toBe('Google user');
  });
});
