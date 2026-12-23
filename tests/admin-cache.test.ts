import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildAdminOverviewCacheKey,
  getOrLoadAdminOverview,
  invalidateAdminOverviewCache,
  normalizeOverviewRangeDays,
} from "@/lib/admin-overview-cache";

describe("admin overview TTL cache", () => {
  beforeEach(() => {
    invalidateAdminOverviewCache();
  });

  it("normalizes rangeDays strictly to 7, 14, or 30", () => {
    expect(normalizeOverviewRangeDays(7)).toBe(7);
    expect(normalizeOverviewRangeDays(14)).toBe(14);
    expect(normalizeOverviewRangeDays(30)).toBe(30);
    expect(normalizeOverviewRangeDays(999)).toBe(14);
    expect(normalizeOverviewRangeDays(Number.NaN)).toBe(14);
    expect(buildAdminOverviewCacheKey("adm-1", "2026-12-24", 99)).toBe(
      "adm-1:2026-12-24:14"
    );
  });

  it("serves cached value within TTL and reloads after expiry", async () => {
    const loader = vi
      .fn<() => Promise<{ count: number }>>()
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 2 });

    const first = await getOrLoadAdminOverview("k1", loader, {
      ttlMs: 1000,
      nowMs: 1000,
    });
    const second = await getOrLoadAdminOverview("k1", loader, {
      ttlMs: 1000,
      nowMs: 1500,
    });
    const third = await getOrLoadAdminOverview("k1", loader, {
      ttlMs: 1000,
      nowMs: 2500,
    });

    expect(first).toEqual({ data: { count: 1 }, cacheStatus: "MISS" });
    expect(second).toEqual({ data: { count: 1 }, cacheStatus: "HIT" });
    expect(third).toEqual({ data: { count: 2 }, cacheStatus: "MISS" });
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("deduplicates concurrent in-flight calls for the same key", async () => {
    let resolveLoad!: (v: { ok: boolean }) => void;
    const loader = vi.fn(
      () =>
        new Promise<{ ok: boolean }>((resolve) => {
          resolveLoad = resolve;
        })
    );

    const p1 = getOrLoadAdminOverview("shared", loader);
    const p2 = getOrLoadAdminOverview("shared", loader);

    resolveLoad({ ok: true });
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(loader).toHaveBeenCalledTimes(1);
    expect(r1.cacheStatus).toBe("MISS");
    expect(r2.cacheStatus).toBe("HIT");
    expect(r1.data).toEqual({ ok: true });
    expect(r2.data).toEqual({ ok: true });
  });

  it("supports bypass and explicit invalidation without caching errors", async () => {
    const okLoader = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce("v1")
      .mockResolvedValueOnce("v2")
      .mockResolvedValueOnce("v3");

    expect((await getOrLoadAdminOverview("k2", okLoader)).data).toBe("v1");
    expect(
      await getOrLoadAdminOverview("k2", okLoader, { bypass: true })
    ).toEqual({ data: "v2", cacheStatus: "BYPASS" });
    expect((await getOrLoadAdminOverview("k2", okLoader)).cacheStatus).toBe(
      "HIT"
    );

    invalidateAdminOverviewCache();
    expect(await getOrLoadAdminOverview("k2", okLoader)).toEqual({
      data: "v3",
      cacheStatus: "MISS",
    });

    const failing = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce("recovered");

    await expect(getOrLoadAdminOverview("k3", failing)).rejects.toThrow("boom");
    expect(await getOrLoadAdminOverview("k3", failing)).toEqual({
      data: "recovered",
      cacheStatus: "MISS",
    });
  });
});
