import { describe, expect, it } from 'vitest';
import { reasonsFor } from '@/lib/insights';
import { marketLines } from '@/lib/market';
import type { Game } from '@/lib/types';
import { topicsIn, voiceOf, type Topic } from '@/lib/voice';
import { ctx, game } from './helpers';

const about = (text: string, score: number, ...topics: Topic[]) => it(`${score}★ ${text}`, () => expect(topicsIn(text, score).sort()).toEqual(topics.sort()));

describe('what a review talks about', () => {
  about('Too many ads after every level, uninstalled.', 1, 'ads', 'quitting');
  about('False advertising! The game is nothing like the ad, just boring match 3', 1, 'misleading', 'boring');
  about('The matches are rigged and full of bots', 2, 'unfair');
  about('Impossible to skip the video', 1);
  about('Been playing for 3 years, I play it every day', 5, 'loyal');
  about('I’ve been hooked for about 2 months', 5, 'loyal');
  about('So relaxing and it keeps my brain active', 5, 'relaxing', 'brain');
  about('Keeps your mind off things', 5);
  about('Great graphics and an amazing story', 5, 'looks', 'story');
  about('Add a camera for the car and character', 5);
  about('Fun to play with my family', 5, 'social');
  about('No ads at all, you never have to pay', 5, 'fair');
  about('It would be perfect if there were no ads', 4);
  about('Never boring!', 4);
  about('good', 5);
  about('', 1);
});

it('keeps counts and an average, but no text', () => {
  const voice = voiceOf([{ score: 1, text: 'Boring. Uninstalled' }, { score: 4, text: 'relaxing' }, { score: 5, text: 'relaxing' }, { score: 0, text: 'x' }], '2026-12-31')!;
  expect(voice).toEqual({ readOn: '2026-12-31', reviews: 3, average: 3.33, topics: { boring: 1, quitting: 1, relaxing: 2 } });
  expect(voiceOf([], '2026-12-31')).toBeNull();
});

const measured = (over: Partial<Game>) =>
  game({ growthSource: 'tracked', growthAsOf: '2026-12-24', growthWindowDays: 7, realInstalls: 1_200_000, installsGained7d: 20_000, growthRate7d: 1, ratingCount: 6000, ...over });
const context = { asOf: ctx.asOf, benchmarks: { PUZZLE: { growth: 0.5, ratings: 4 } } };
const voice = (average: number, topics: object = {}, reviews = 150) => ({ readOn: '2026-12-24', reviews, average, topics });

describe('in the judgement of a game', () => {
  it('finds a good rating that recent players no longer share', () => {
    expect(reasonsFor('hype', measured({ rating: 4.7, voice: voice(3.45) }), context)).toEqual(['+20K downloads a week', 'Recent reviews average 3.5, the rating says 4.7']);
    expect(reasonsFor('hype', measured({ rating: 4.7, voice: voice(3.46) }), context)).toBeNull();
    expect(reasonsFor('hype', measured({ rating: 4.7, voice: voice(2, {}, 49) }), context)).toBeNull();
  });
  it('weighs players who stay against players who leave', () => {
    const engaged = 'in the top third';
    expect(reasonsFor('retention', measured({ voice: voice(4, { quitting: 9, loyal: 4 }) }), context)).toBeNull();
    expect(reasonsFor('retention', measured({ voice: voice(4, { quitting: 9, loyal: 5 }) }), context)!.join()).toContain(engaged);
    // Few ratings per download, but its reviews are full of regulars.
    const regulars = measured({ ratingCount: 1000, voice: voice(4, { loyal: 4, quitting: 2 }) });
    expect(reasonsFor('retention', regulars, context)).toEqual([expect.stringContaining('Still growing'), '4 of 150 recent reviews mention playing for a long time, 2 mention giving up']);
    expect(reasonsFor('retention', { ...regulars, voice: voice(4, { loyal: 3 }) }, context)).toBeNull();
  });
});

it('adds up what players feel per genre, once enough games were read', () => {
  const many = (genre: Game['genre'], n: number, topics: object) => Array.from({ length: n }, (_, i) => measured({ appId: `com.${genre}${i}`, genre, voice: voice(4, topics, 100) }));
  const { lines, voice: all } = marketLines([...many('WORD', 15, { brain: 10 }), ...many('CARD', 14, { brain: 1 }), measured({ genre: 'CARD' }), measured({ genre: 'CARD' })], 'genre', ctx.asOf);
  expect(lines.find((l) => l.id === 'WORD')!.voice).toMatchObject({ games: 15, reviews: 1500, topics: { brain: 0.1 } });
  expect(lines.find((l) => l.id === 'CARD')!.voice).toBeNull();
  expect(all!.topics.brain).toBeCloseTo(164 / 2900);
});
