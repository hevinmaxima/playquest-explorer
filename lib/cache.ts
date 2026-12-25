/**
 * Remembers results, shares one request between simultaneous callers, and forgets failures.
 * Expired entries are still served while a fresh copy loads, so only the first visitor waits.
 */
export function cached<T>(ttl: number, maxEntries: number, load: (key: string) => Promise<T>) {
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
      value.catch(() => entries.delete(key));
      return value;
    }
    if (Date.now() - hit.at >= ttl && !hit.refreshing) {
      hit.refreshing = true;
      load(key).then(
        (fresh) => store(key, Promise.resolve(fresh)),
        () => {
          hit.refreshing = false;
        },
      );
    }
    return hit.value;
  };
}
