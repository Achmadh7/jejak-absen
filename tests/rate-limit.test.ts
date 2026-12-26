import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  getClientIp,
  resetRateLimitBucketsForTest,
} from "@/lib/rate-limit";

describe("rate-limit", () => {
  beforeEach(() => resetRateLimitBucketsForTest());

  it("allows requests up to limit and blocks afterwards until window resets", () => {
    const r1 = checkRateLimit("login:1.1.1.1", {
      limit: 2,
      windowMs: 10_000,
      nowMs: 1_000,
    });
    const r2 = checkRateLimit("login:1.1.1.1", {
      limit: 2,
      windowMs: 10_000,
      nowMs: 2_000,
    });
    const r3 = checkRateLimit("login:1.1.1.1", {
      limit: 2,
      windowMs: 10_000,
      nowMs: 3_000,
    });
    const r4 = checkRateLimit("login:1.1.1.1", {
      limit: 2,
      windowMs: 10_000,
      nowMs: 11_001,
    });

    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(r3.ok).toBe(false);
    expect(r3.retryAfterSec).toBe(8);
    expect(r4.ok).toBe(true);
  });

  it("extracts first IP from x-forwarded-for or falls back cleanly", () => {
    const req1 = new Request("https://example.com", {
      headers: { "x-forwarded-for": "203.0.113.5, 10.0.0.1" },
    });
    const req2 = new Request("https://example.com");
    expect(getClientIp(req1)).toBe("203.0.113.5");
    expect(getClientIp(req2)).toBe("unknown");
  });
});
