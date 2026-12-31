import { expect, it } from 'vitest';
import { Budget } from '@/lib/library/budget';
import { Library } from '@/lib/library/library';

const noon = new Date(2026, 11, 31, 12).getTime();
const HOUR = 3_600_000;

it('remembers what was used today, and starts again at midnight', () => {
  const notes = new Library(':memory:');
  let now = noon;
  const budget = new Budget(notes, 1000, () => now);
  budget.spend(600);
  expect(budget.exhausted()).toBe(false);
  // The app was closed and opened again.
  const again = new Budget(notes, 1000, () => now);
  again.spend(500);
  expect(again.used()).toBe(1100);
  expect(again.exhausted()).toBe(true);
  expect(again.resetsAt()).toBe(new Date(2027, 0, 1).getTime());
  now += 12 * HOUR;
  expect(again.exhausted()).toBe(false);
  expect(again.used()).toBe(0);
  again.spend(1);
  expect(again.used()).toBe(1);
});

it('is never exhausted without a limit, but still counts', () => {
  const budget = new Budget(new Library(':memory:'), null, () => noon);
  budget.spend(1e15);
  expect(budget.exhausted()).toBe(false);
  expect(budget.used()).toBe(1e15);
});
