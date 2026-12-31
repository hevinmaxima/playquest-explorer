import { signalsIn } from './behavior.ts';

/**
 * What players of a game talk about, from its newest reviews. Only counts and averages are kept, never
 * a text or a name. Found by English keywords, so it is a hint rather than an exact count.
 */
export const COMPLAINTS = {
  ads: 'Too many ads',
  paywall: 'Paywalls and prices',
  bugs: 'Bugs and crashes',
  boring: 'Boring or repetitive',
  unfair: 'Unfair or too hard',
  misleading: 'Not like the ads',
  quitting: 'Giving up',
} as const;
export const PRAISE = {
  loyal: 'Playing for a long time',
  relaxing: 'Relaxing',
  brain: 'Good for the mind',
  social: 'Friends and family',
  looks: 'Beautiful',
  story: 'Story and characters',
  fair: 'Fair without paying',
} as const;
export type Complaint = keyof typeof COMPLAINTS;
export type Praise = keyof typeof PRAISE;
export type Topic = Complaint | Praise;
export const TOPICS = { ...COMPLAINTS, ...PRAISE };
export const TOPIC_IDS = Object.keys(TOPICS) as Topic[];

/** "not boring", "never crashes": the words before a match turn it around. */
const DENIED = /\b(no|not|non|never|without|zero|isn'?t|aren'?t|wasn'?t|doesn'?t|don'?t|didn'?t|hasn'?t|haven'?t|hardly|barely|won'?t|can'?t|cannot|nothing)\b[^.!?\n]{0,14}$/i;

/** "Would be perfect if there were no ads" is not praise, and neither is paying for it. */
const WISH = /\b(if|wish|please|should|could|bundle|buy|bought|paid|pay|unless|until|when)\b[^.!?\n]{0,40}\b(no|without) (\w+ )?(ads?|adverts?)\b/i;

function says(text: string, pattern: RegExp, deniable = true): boolean {
  for (const match of text.matchAll(pattern))
    if (!deniable || !DENIED.test(text.slice(Math.max(0, match.index - 30), match.index))) return true;
  return false;
}

const SPAN = String.raw`(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|many|several|few|couple( of)?)\+? ?(plus |or more |long |good |whole )?`;
const RULES: Record<Exclude<Topic, 'ads' | 'paywall' | 'bugs' | 'fair'>, { pattern: RegExp; when?: (score: number) => boolean; deniable?: boolean }> = {
  boring: { pattern: /\b(boring|bored of|got bored|gets? old|repetitive|same (thing|levels?|stuff) (over|again)|monotonous|tedious)\b/gi, when: (s) => s <= 4 },
  unfair: { pattern: /\b(unfair|rigged|impossible (level|to (win|beat|pass|complete|finish|progress))|(is|are|it'?s|becomes?|almost|nearly) impossible(?! to (skip|close|watch))|cheat(s|ing|ers?)?|hackers?|too (hard|difficult)|unbeatable|bots)\b/gi, when: (s) => s <= 3 },
  misleading: { pattern: /\b(false|fake|misleading|deceptive|lying) (ad|ads|advert\w*|game)\b|\bfalse advertis\w*|\bmisleading\b|\bclick ?bait\b|\b(not|nothing|isn'?t|wasn'?t)( even| at all| anything)? (like|the same as|as|what)( is| was|'s)?( in| on)? ?(the |they |their |it )?(ads?|advert\w*|shown|trailer|pictures?|screenshots?)\b/gi, deniable: false },
  quitting: { pattern: /\b(uninstall(ed|ing)?|delet(ed|ing) (it|this|the (game|app))|(going to|gonna|will|have to|about to) delete|quit(ting)? (playing|this|the)|stopped playing|(done|finished) with this (game|app)|don'?t (download|install|waste|bother))\b/gi, when: (s) => s <= 3, deniable: false },
  loyal: {
    pattern: new RegExp(
      String.raw`\b(for|over|past|last|after|been) (the (past|last) |about |almost |nearly |around |like |well over |over |more than )?${SPAN}(years?|yrs?|months?|decades?)\b|\b(played|playing|play|had|loved|love) [^.!?\n]{0,30}\bfor (years|months|ages|a long time|so long)\b|\bplay (it |this |this game )?(every ?day|daily|each day|every (night|morning))\b|\b(since (I was|childhood|20[012]\d|the beginning|launch|day one))\b`,
      'gi',
    ),
    when: (s) => s >= 3, deniable: false,
  },
  relaxing: { pattern: /\b(relax(es|ing|ed)?|calm(s|ing)?|sooth(es|ing)|stress (relief|reliever|free)|de-?stress|unwind|peaceful|cozy|therapeutic|satisfying)\b/gi, when: (s) => s >= 4 },
  brain: { pattern: /\b(brain|mind)(?! off) ?(active|sharp|game|teas\w*|training|exercise|stimulat\w*|going|working|healthy)?\b[^.!?\n]{0,20}\b(sharp|active|exercis\w*|stimulat\w*|train\w*|teas\w*|work\w*|think\w*|challeng\w*|good|busy|healthy)\b|\b(keeps?|exercis\w*|stimulat\w*|train\w*|challeng\w*|good for|great for|sharpen\w*|helps?) (me |my |the |your )?(mind|brain|memory|thinking)\b(?! off)|\bmakes? (me|you) think\b|\b(educational|mentally|learn(ed|ing|s)? (a lot|new|how|to|so much|words?|while))\b/gi, when: (s) => s >= 4 },
  social: { pattern: /\b(with|against) (my |our |other |all my |a |your )?(friends?|family|wife|husband|kids?|children|son|daughter|brothers?|sisters?|mom|dad|grand\w+|cousins?|people|players)\b|\bmy (kids?|son|daughter|children|toddler|grand\w+|[\w ]{0,8}year old) (loves?|enjoys?|plays?|likes?)\b/gi, when: (s) => s >= 4 },
  looks: { pattern: /\b(beautiful(ly)?|gorgeous|stunning|(great|good|amazing|awesome|nice|excellent|incredible|realistic|best|cool|lovely|fantastic) (graphics?|visuals?|art ?(style|work)?|animations?|design)|graphics? (is|are) (so |very |really |also |just |pretty )?(great|good|amazing|awesome|nice|excellent|incredible|realistic|best|cool|perfect))\b/gi, when: (s) => s >= 4 },
  story: { pattern: /\b(story ?lines?|(the|great|good|amazing|love|nice|interesting|best|and|a) (story|stories|plot|lore|narrative)|(great|good|love|cool|amazing|nice|cute|best|favou?rite|awesome|interesting|beautiful) (the |all the |all )?characters?|characters? (are|design\w*|development))\b/gi, when: (s) => s >= 4 },
};

/** Which topics a single review touches. Star ratings without words touch none. */
export function topicsIn(raw: string, score: number): Topic[] {
  const text = raw.replace(/[’‘]/g, "'");
  // "Nothing like the ad" is about a promise, not about too many ads.
  const signals = signalsIn(text.replace(RULES.misleading.pattern, ' '), score);
  const found: Topic[] = [];
  if (signals.includes('forcedAds')) found.push('ads');
  if (signals.includes('payToWin')) found.push('paywall');
  if (signals.includes('crashes') && score <= 4) found.push('bugs');
  if (signals.includes('f2pFriendly') && score >= 4 && !WISH.test(text)) found.push('fair');
  for (const [topic, { pattern, when, deniable }] of Object.entries(RULES) as [keyof typeof RULES, (typeof RULES)[keyof typeof RULES]][])
    if ((!when || when(score)) && says(text, pattern, deniable)) found.push(topic);
  return found;
}

/** What the newest reviews of one game add up to. */
export interface Voice {
  /** YYYY-MM-DD */
  readOn: string;
  reviews: number;
  /** Their average stars. */
  average: number;
  /** In how many reviews a topic came up. Topics nobody mentioned are left out. */
  topics: Partial<Record<Topic, number>>;
}

export const REVIEWS_READ = 150;
/** Fewer reviews than this say little about a game. */
export const ENOUGH_REVIEWS = 50;

export function voiceOf(reviews: readonly { score: number; text?: string | null }[], readOn: string): Voice | null {
  const valid = reviews.filter((r) => r.score >= 1);
  if (valid.length === 0) return null;
  const topics: Voice['topics'] = {};
  for (const r of valid) for (const topic of topicsIn(r.text ?? '', r.score)) topics[topic] = (topics[topic] ?? 0) + 1;
  const average = Math.round((valid.reduce((sum, r) => sum + r.score, 0) / valid.length) * 100) / 100;
  return { readOn, reviews: valid.length, average, topics };
}

/** Null when there is no voice, or too little of it. */
export const usable = (voice: Voice | null | undefined) => (voice && voice.reviews >= ENOUGH_REVIEWS ? voice : null);
