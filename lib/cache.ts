/**
 * Remembers results, shares one request between simultaneous callers, and forgets failures.
 * Expired entries are still served while a fresh copy loads, so only the first visitor waits.
 */
export function cached<T>(
  ttl: number,
  maxEntries: number,
  load: (key: string) => Promise<T>,
  /** Results that are not worth keeping are asked for again the next time. */
  keep: (value: T) => boolean = () => true,
) {
  const entries = new Map<string, { at: number; value: Promise<T>; refreshing: boolean }>();
  const store = (key: string, value: Promise<T>) => {
    entries.delete(key);
    entries.set(key, { at: Date.now(), value, refreshing: false });
    if (entries.size > maxEntries) entries.delete(entries.keys().next().value!);
  };
  return (key: string): Promise<T> => {
    const hit = entries.get(key);
    if (!hit) {
      const value = load(key);
      store(key, value);
      value.then(
        (result) => !keep(result) && entries.delete(key),
        () => entries.delete(key),
      );
      return value;
    }
    if (Date.now() - hit.at >= ttl && !hit.refreshing) {
      hit.refreshing = true;
      load(key).then(
        (fresh) => {
          if (keep(fresh)) store(key, Promise.resolve(fresh));
          else hit.refreshing = false;
        },
        () => {
          hit.refreshing = false;
        },
      );
    }
    return hit.value;
  };
}
