import { expect, it } from 'vitest';
import { extend, follow, NO_TRAIL, parseTrail, previousOf } from '@/lib/trail';

const crumb = (id: string) => ({ appId: id, title: id.toUpperCase() });

it('leads back through every game, also when one was opened twice', () => {
  let t = follow(NO_TRAIL, 'a');
  expect(previousOf(t)).toBeNull();
  t = extend(t, crumb('a'), 'b');
  t = extend(t, crumb('b'), 'a');
  t = extend(t, crumb('a'), 'c');
  t = parseTrail(JSON.stringify(follow(t, 'c')));
  const seen = [];
  for (let p = previousOf(t); p; p = previousOf(t)) {
    seen.push(p.title);
    t = follow(t, p.appId);
  }
  expect(seen).toEqual(['A', 'B', 'A']);
  expect(previousOf(follow(t, 'b'))).toEqual(crumb('a')); // Forward
});

it('forgets the trail when another game is opened from the list', () => {
  const t = extend(follow(NO_TRAIL, 'a'), crumb('a'), 'b');
  expect(previousOf(follow(t, 'z'))).toBeNull();
  expect(extend(t, crumb('q'), 'r').games).toHaveLength(2);
});

it('ignores damaged storage', () => {
  for (const text of [null, '', '{}', '{"games":[1],"at":0}', '[]']) expect(parseTrail(text)).toEqual(NO_TRAIL);
});
