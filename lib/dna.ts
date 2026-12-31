import type { Game } from './types.ts';

/** [label, matches a store tag, matches the wording of the listing (optional, must be unmistakable)] */
const MECHANICS: [string, RegExp, RegExp?][] = [
  ['Roguelike', /rogue-?li[kt]e/i, /\brogue-?li[kt]e\b/i],
  ['Deckbuilder', /card battler|deck/i, /\bdeck-?build(ing|er)\b/i],
  ['Turn-Based', /turn-based|tactics|abstract strategy/i, /\bturn-based\b/i],
  ['Idle', /\bidle\b|incremental/i, /\bidle (game|rpg|tycoon|clicker)\b|\bincremental game\b/i],
  ['Open World', /open world/i, /\bopen[- ]world\b/i],
  ['Sandbox', /sandbox/i, /\bsandbox (game|world|mode)\b/i],
  ['Survival', /survival/i, /\bsurvival (game|horror|rpg)\b/i],
  ['Crafting', /crafting|handicraft/i, /\bcraft(ing)? (items|weapons|tools|system)\b/i],
  ['Tower Defense', /tower defen[sc]e/i, /\btower defen[sc]e\b/i],
  ['4X Strategy', /\b4x\b|civilization/i],
  ['Base Building', /build & battle|city-building|construction/i, /\bbase[- ]building\b|\bbuild your (base|village|city|kingdom)\b/i],
  ['Gacha', /gacha/i, /\bgacha\b/i],
  ['Auto Battler', /auto ?(battler|chess)/i, /\bauto[- ]?(battler|chess)\b/i],
  ['Battle Royale', /battle royale/i, /\bbattle royale\b/i],
  ['Shooter', /shooter|bulletstorm|\bshoot\b/i],
  ['Hack & Slash', /hack & slash/i, /\bhack (and|&|n) slash\b/i],
  ['Fighting', /\bfighting\b/i],
  ['Platformer', /platformer/i, /\bplatformer\b/i],
  ['Endless Runner', /\brunner\b/i, /\bendless runner\b/i],
  ['Match-3', /match 3/i, /\bmatch[- ]?(3|three)\b/i],
  ['Merge', /\bmerge\b/i, /\bmerge (game|puzzle|items)\b/i],
  ['Physics', /ragdoll|physics/i, /\bphysics-based\b/i],
  ['Logic Puzzle', /\blogic\b|brain teaser/i],
  ['Word Play', /^word$|crossword/i],
  ['Solitaire', /solitaire/i],
  ['Management', /management|tycoon|business empire/i, /\btycoon\b/i],
  ['Farming', /farming/i, /\bfarming (game|sim)/i],
  ['Story-Driven', /interactive story|visual novel|detective|mystery/i, /\b(story-driven|visual novel|interactive story)\b/i],
  ['Horror', /horror/i, /\bhorror game\b/i],
  ['Rhythm', /rhythm|music sim/i, /\brhythm game\b/i],
  ['Racing', /racing|car race|stunt driving/i],
  ['Slots', /\bslots\b/i],
  ['Collecting', /collect|pet\b/i, /\bcollectible card\b/i],
  ['MMO', /mmo/i, /\bmmo(rpg)?\b/i],
  ['Co-op', /co-?op/i, /\bco-?op\b/i],
  ['PvP', /pvp|competitive multiplayer|battle arena/i, /\bpvp\b/i],
];

const MAX = 8;
/** Every style a game can have, for the filter. */
export const STYLES = [...MECHANICS.map(([label]) => label), 'Offline', 'Offline Campaign', 'Multiplayer'].sort();

/**
 * The core mechanics of a game, from its store tags and, when available, its description. How it is
 * played (offline, together) comes last, from facts that were already checked.
 */
export function gameplayDNAOf(
  g: Pick<Game, 'title' | 'summary' | 'tags' | 'offline' | 'multiplayer' | 'controller'>,
  description = '',
): string[] {
  const text = `${g.title}\n${g.summary}\n${description}`;
  const mechanics = MECHANICS.filter(([, tag, words]) => g.tags.some((t) => tag.test(t)) || words?.test(text)).map(([label]) => label);
  const story = g.offline && (mechanics.includes('Story-Driven') || /\b(campaign|story mode)\b/i.test(text));
  const social = mechanics.some((m) => ['Co-op', 'PvP', 'MMO'].includes(m));
  return [
    ...mechanics.slice(0, MAX - 2),
    ...(g.offline ? [story ? 'Offline Campaign' : 'Offline'] : []),
    ...(g.multiplayer && !social ? ['Multiplayer'] : []),
  ];
}

const MODES = new Set(['Offline', 'Offline Campaign', 'Multiplayer', 'Co-op', 'PvP']);
/** Mechanics two games share. How they are played says little about what they are, so it counts for less. */
export const dnaOverlap = (a: Pick<Game, 'gameplayDNA'>, b: Pick<Game, 'gameplayDNA'>) =>
  a.gameplayDNA.reduce((sum, tag) => sum + (b.gameplayDNA.includes(tag) ? (MODES.has(tag) ? 0.5 : 2) : 0), 0);
