export const ADMIN_OVERVIEW_CACHE_TTL_MS = 15_000;
const MAX_CACHE_ENTRIES = 50;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export type OverviewCacheStatus = "HIT" | "MISS" | "BYPASS";

const overviewCache = new Map<string, CacheEntry<unknown>>();
const inFlightLoads = new Map<string, Promise<unknown>>();
let cacheGeneration = 0;

export function normalizeOverviewRangeDays(raw: number): 7 | 14 | 30 {
  if (raw === 7 || raw === 30) return raw;
  return 14;
}

export function buildAdminOverviewCacheKey(
  adminUserId: string,
  dateStr: string,
  rangeDays: number
): string {
  const safeRange = normalizeOverviewRangeDays(rangeDays);
  return `${adminUserId}:${dateStr}:${safeRange}`;
}

function pruneCache(nowMs: number) {
  for (const [key, entry] of overviewCache.entries()) {
    if (entry.expiresAt <= nowMs) {
      overviewCache.delete(key);
    }
  }
  while (overviewCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = overviewCache.keys().next().value;
    if (!oldestKey) break;
    overviewCache.delete(oldestKey);
  }
}

export function invalidateAdminOverviewCache(): void {
  cacheGeneration += 1;
  overviewCache.clear();
  inFlightLoads.clear();
}

export async function getOrLoadAdminOverview<T>(
  key: string,
  loader: () => Promise<T>,
  options?: {
    bypass?: boolean;
    ttlMs?: number;
    nowMs?: number;
  }
): Promise<{ data: T; cacheStatus: OverviewCacheStatus }> {
  const bypass = Boolean(options?.bypass);
  const ttlMs = options?.ttlMs ?? ADMIN_OVERVIEW_CACHE_TTL_MS;
  const nowMs = options?.nowMs ?? Date.now();

  if (!bypass) {
    const existing = overviewCache.get(key) as CacheEntry<T> | undefined;
    if (existing && existing.expiresAt > nowMs) {
      return { data: existing.value, cacheStatus: "HIT" };
    }
    if (existing) {
      overviewCache.delete(key);
    }

    const pending = inFlightLoads.get(key) as Promise<T> | undefined;
    if (pending) {
      const data = await pending;
      return { data, cacheStatus: "HIT" };
    }
  }

  const loadGen = cacheGeneration;
  const loadPromise = loader().then((data) => {
    if (loadGen === cacheGeneration) {
      const writeNow = options?.nowMs ?? Date.now();
      pruneCache(writeNow);
      overviewCache.set(key, {
        value: data,
        expiresAt: writeNow + ttlMs,
      });
    }
    return data;
  });

  if (!bypass) {
    inFlightLoads.set(key, loadPromise);
  }

  try {
    const data = await loadPromise;
    return { data, cacheStatus: bypass ? "BYPASS" : "MISS" };
  } finally {
    if (!bypass && inFlightLoads.get(key) === loadPromise) {
      inFlightLoads.delete(key);
    }
  }
}
