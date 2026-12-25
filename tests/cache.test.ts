import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cached } from '@/lib/cache';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('shares one request between simultaneous callers', async () => {
  const load = vi.fn(async (k: string) => k);
  const get = cached(1000, 5, load);
  await Promise.all([get('a'), get('a')]);
  expect(load).toHaveBeenCalledTimes(1);
});

it('retries after a failure', async () => {
  const load = vi.fn<(k: string) => Promise<string>>().mockRejectedValueOnce(new Error('down')).mockResolvedValue('ok');
  const get = cached(1000, 5, load);
  await expect(get('a')).rejects.toThrow('down');
  expect(await get('a')).toBe('ok');
});

it('serves the old value while refreshing, and survives a failed refresh', async () => {
  let n = 0;
  const load = vi.fn(async () => {
    n++;
    if (n === 2) throw new Error('down');
    return n;
  });
  const get = cached(1000, 5, load);
  expect(await get('a')).toBe(1);
  vi.advanceTimersByTime(1000);
  expect(await get('a')).toBe(1); // starts refresh 2, which fails
  await vi.runAllTimersAsync();
  expect(await get('a')).toBe(1); // starts refresh 3
  await vi.runAllTimersAsync();
  expect(await get('a')).toBe(3);
});

it('drops the oldest entry when full', async () => {
  const load = vi.fn(async (k: string) => k);
  const get = cached(1000, 1, load);
  await get('a');
  await get('b');
  await get('a');
  expect(load).toHaveBeenCalledTimes(3);
});

it('does not keep results that are not worth keeping', async () => {
  let n = 0;
  const get = cached(1000, 5, async () => ++n, (v) => v > 1);
  expect(await get('a')).toBe(1);
  await Promise.resolve();
  expect(await get('a')).toBe(2);
  expect(await get('a')).toBe(2);
});
