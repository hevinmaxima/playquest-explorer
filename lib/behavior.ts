import type { Review, SentimentAnalysis, Signal } from './types.ts';

export const REVIEW_SAMPLE = 60;

export const SIGNAL_INFO: Record<Signal, { label: string; good: boolean }> = {
  forcedAds: { label: 'Forced / Excessive Ads', good: false },
  payToWin: { label: 'Pay-to-Win / Paywall', good: false },
  crashes: { label: 'Crashes / Freezes / Lag', good: false },
  battery: { label: 'Battery Drain / Overheating', good: false },
  f2pFriendly: { label: 'F2P Friendly Praise', good: true },
  offlineFriendly: { label: 'Offline Play Praise', good: true },
};

/** Words that turn the statement around, shortly before the topic: "no ads", "never crashes". */
const NEGATION = /\b(no|not|non|never|without|zero|isn'?t|aren'?t|doesn'?t|don'?t|didn'?t|hasn'?t|haven'?t|hardly|barely|few|fewer|free of|removed?|won'?t|can'?t|cannot)\b[^.!?\n]{0,18}$/i;

const TOPIC: Record<Exclude<Signal, 'f2pFriendly' | 'offlineFriendly'>, RegExp> = {
  forcedAds: /\b(ads?|adverts?|advertisements?|advertising|commercials?)\b/gi,
  payToWin: /\bp2w\b|\bpay[- ]?(to|2)[- ]?(win|play|progress)\b|\bpay ?walls?\b|\b(cash|money)[- ]?grab|\bmoney hungry\b|\bgreedy\b|\b(have|has|need|must|forced) to (pay|spend|buy)\b|\b(too|so|very|over) ?(expensive|priced)\b|\bmicro-?transactions?\b/gi,
  crashes: /\bcrash(es|ed|ing)?\b|\bfreez(e|es|ing)\b|\bfroze(n)?\b|\blag(s|gy|ging)?\b|\bstutter(s|ing)?\b|\bglitch(es|y|ed)?\b|\bbug(s|gy|ged)?\b|\b(black|white) screen\b|\bwon'?t (open|load|start)\b|\b(can'?t|cannot|doesn'?t|not) (open|load|start|log ?in)(ing)?\b|\bnot working\b|\bstopped working\b/gi,
  battery: /\bbattery\b|\boverheat(s|ed|ing)?\b|\b(phone|device|tablet|mobile)\b[^.!?\n]{0,25}\b(hot|heats?|heating|warm)\b|\bheat(s|ing)? (up )?(my|the) (phone|device|tablet|mobile)\b/gi,
};

const F2P = /\b(f2p|free[- ]to[- ]play)[- ]friendly\b|\bfriendly (to|for) (f2p|free)\b|\b(no|not|isn'?t|without|never|zero|non)\b[^.!?\n]{0,15}\b(pay[- ]?(to|2)[- ]?win|p2w|pay ?walls?)\b|\b(don'?t|do not|never|without) (have to|need to|needing to|having to) (pay|spend|buy)\b|\bwithout (paying|spending)\b|\b(completely|totally|actually|100%) free\b|\bno (forced |annoying |intrusive )?(ads?|adverts?|microtransactions)\b/i;

const NOT_OFFLINE = /\b(no|not|isn'?t|can'?t|cannot|doesn'?t|won'?t|wish|add|need|needs|want|please|should|lacks?)\b[^.!?\n]{0,30}\boffline\b|\b(needs?|requires?) (an? )?(internet|wi-?fi|connection)\b/i;
const OFFLINE = /\boffline\b|\b(without|no|don'?t need|doesn'?t need|not need) (any |an |the )?(internet|wi-?fi|connection|data)\b/i;
/** "No internet connection" is mostly an error message, not praise. */
const CONNECTION_ERROR = /\b(says?|saying|shows?|error|keeps?|message)\b[^.!?\n]{0,25}\bno (internet|connection|wi-?fi)\b/i;

/** A topic counts when it is mentioned at least once without being denied. */
function complains(text: string, topic: RegExp) {
  for (const match of text.matchAll(topic)) {
    // "can't open" carries its own negation, which is part of the complaint.
    if (/^(won|can|does|not|stopped)/i.test(match[0]) || !NEGATION.test(text.slice(Math.max(0, match.index - 40), match.index))) return true;
  }
  return false;
}

/**
 * What a review talks about, by keywords. English only, so reviews in other languages count as
 * mentioning nothing. The bars are a summary, not a verdict on any single review.
 */
export function signalsIn(raw: string, score: number): Signal[] {
  const text = raw.replace(/[’‘]/g, "'");
  const found: Signal[] = [];
  // Happy players also write "watch ads for rewards", which is not a complaint.
  if (complains(text, TOPIC.forcedAds) && (score <= 3 || /\b(too many|so many|lots? of|constant|forced|every|annoying|long|unskippable|30 ?sec)/i.test(text))) found.push('forcedAds');
  if (complains(text, TOPIC.payToWin)) found.push('payToWin');
  if (complains(text, TOPIC.crashes)) found.push('crashes');
  if (complains(text, TOPIC.battery)) found.push('battery');
  if (F2P.test(text) && !found.includes('payToWin')) found.push('f2pFriendly');
  if (OFFLINE.test(text) && !NOT_OFFLINE.test(text) && !CONNECTION_ERROR.test(text) && score >= 3) found.push('offlineFriendly');
  return found;
}

const percent = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

export function analyzeReviews(reviews: readonly Review[], lifetime: number | null): SentimentAnalysis {
  const n = reviews.length;
  const share = (signal: Signal) => percent(reviews.filter((r) => r.signals?.includes(signal)).length, n);
  const recent = n === 0 ? null : Math.round((reviews.reduce((sum, r) => sum + r.score, 0) / n) * 10) / 10;
  return {
    sampleSize: n,
    recentAverageScore: recent,
    scoreDrift: recent === null || lifetime === null ? null : Math.round((recent - lifetime) * 10) / 10,
    developerReplyRatePct: n === 0 ? null : percent(reviews.filter((r) => r.reply).length, n),
    behaviorFlags: {
      forcedAds: share('forcedAds'),
      payToWin: share('payToWin'),
      crashes: share('crashes'),
      battery: share('battery'),
      f2pFriendly: share('f2pFriendly'),
      offlineFriendly: share('offlineFriendly'),
    },
  };
}

/** Topic filters above the reviews. */
export const TOPICS: { id: string; label: string; signals: Signal[] }[] = [
  { id: 'ads', label: 'Ads', signals: ['forcedAds'] },
  { id: 'paywall', label: 'Paywall', signals: ['payToWin'] },
  { id: 'bugs', label: 'Bugs', signals: ['crashes', 'battery'] },
  { id: 'offline', label: 'Offline', signals: ['offlineFriendly'] },
];
