import "server-only";

/** Share concurrent public reads. An expired value must never be returned while
 * a background refresh runs, even on the first visit after a long idle period. */
export function freshRead<Args extends (string | number)[], Result>(
  read: (...args: Args) => Promise<Result>, ttlMs: number, limit = 128,
) {
  const entries = new Map<string, { expires: number; value: Promise<Result> }>();
  return (...args: Args) => {
    const key = JSON.stringify(args);
    const current = entries.get(key);
    const now = Date.now();
    if (current && now < current.expires) return current.value;
    entries.delete(key);
    if (entries.size >= limit) entries.delete(entries.keys().next().value!);
    const value = read(...args).catch(error => {
      if (entries.get(key)?.value === value) entries.delete(key);
      throw error;
    });
    entries.set(key, { value, expires: now + ttlMs });
    return value;
  };
}
