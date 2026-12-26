import { NextResponse } from "next/server";

interface Bucket {
  count: number;
  resetAt: number;
}

// shortcut: in-memory per serverless instance; move to Upstash Redis or Vercel WAF if cross-instance limits are needed.
const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5_000;

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "unknown";
}

function pruneBuckets(nowMs: number) {
  for (const [k, b] of buckets.entries()) {
    if (b.resetAt <= nowMs) buckets.delete(k);
  }
  while (buckets.size > MAX_BUCKETS) {
    const oldest = buckets.keys().next().value;
    if (!oldest) break;
    buckets.delete(oldest);
  }
}

export function checkRateLimit(
  key: string,
  options: { limit: number; windowMs: number; nowMs?: number }
): { ok: boolean; remaining: number; retryAfterSec: number } {
  const nowMs = options.nowMs ?? Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= nowMs) {
    if (buckets.size >= MAX_BUCKETS) pruneBuckets(nowMs);
    buckets.set(key, { count: 1, resetAt: nowMs + options.windowMs });
    return {
      ok: true,
      remaining: Math.max(0, options.limit - 1),
      retryAfterSec: 0,
    };
  }

  if (existing.count >= options.limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - nowMs) / 1000)),
    };
  }

  existing.count += 1;
  return {
    ok: true,
    remaining: Math.max(0, options.limit - existing.count),
    retryAfterSec: 0,
  };
}

export function rateLimitResponse(
  retryAfterSec: number,
  message = "Terlalu banyak permintaan. Coba lagi sebentar."
): NextResponse {
  return NextResponse.json(
    { error: message },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSec) },
    }
  );
}

export function resetRateLimitBucketsForTest(): void {
  buckets.clear();
}
