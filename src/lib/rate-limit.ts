import { NextResponse } from 'next/server'

/**
 * Fichr AI — tiny in-memory sliding-window rate limiter (no dependencies).
 *
 * Scope: protects the LLM-backed routes (analyze / research / plan) from abuse.
 * CRUD endpoints on /api/ideas intentionally stay unlimited.
 *
 * Trusted client IP:
 * - On Vercel, use the platform-sanitized `x-vercel-forwarded-for` (or
 *   `x-real-ip`) header. Vercel overwrites client-supplied forwarding headers.
 * - Elsewhere, read `x-forwarded-for` from the right. `TRUSTED_PROXY_HOPS`
 *   controls how many proxies we trust (default 0: no forwarding header is
 *   trusted). Set it to the exact proxy count when deploying behind one; a
 *   client-supplied prefix is never used as the bucket key.
 *
 * Memory:
 * - Buckets carry an `expiresAt` derived from their newest accepted timestamp.
 * - Expired buckets are pruned opportunistically (normally at most every 30s);
 *   capacity pressure trims LRU keys, and the map is capped at 10k keys so
 *   unique spoofed IPs cannot grow it forever.
 *
 * Note: state lives in module memory (per server process) — resets on restart.
 */

export interface RateLimitOptions {
  /** Logical bucket name, e.g. 'analyze' | 'research' | 'plan' */
  key: string
  /** Max accepted requests per client within the window */
  limit: number
  /** Window length in milliseconds */
  windowMs: number
}

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number }

interface RateLimitBucket {
  timestamps: number[]
  expiresAt: number
}

const buckets = new Map<string, RateLimitBucket>()
const BUCKET_SWEEP_INTERVAL_MS = 30_000
const MAX_BUCKETS = 10_000
let lastSweepAt = 0

function trustedProxyHops(): number {
  const raw = process.env.TRUSTED_PROXY_HOPS?.trim()
  if (!raw) return 0
  const parsed = Number(raw)
  if (!Number.isInteger(parsed) || parsed < 0) return 0
  return Math.min(parsed, 20)
}

function firstHeaderValue(value: string | null): string {
  return value?.split(',')[0]?.trim() ?? ''
}

function clientIp(req: Request): string {
  // Vercel overwrites forwarding headers at the edge, so this value cannot be
  // supplied by the browser. Prefer the Vercel-specific alias when present.
  if (process.env.VERCEL === '1') {
    const platformIp =
      firstHeaderValue(req.headers.get('x-vercel-forwarded-for')) ||
      req.headers.get('x-real-ip')?.trim() ||
      ''
    if (platformIp) return platformIp
  }

  const chain = (req.headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  if (chain.length === 0) return 'local'

  const hops = trustedProxyHops()
  if (hops < 1) return 'local'

  // A proxy appends the peer it saw; the trusted hop is counted from the right.
  return chain[chain.length - hops] ?? 'local'
}

function trimBuckets(): void {
  // Map insertion order is refreshed on every access; delete the
  // least-recently-used keys first when the hard cap is exceeded.
  for (const key of buckets.keys()) {
    if (buckets.size <= MAX_BUCKETS) break
    buckets.delete(key)
  }
}

function sweepBuckets(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.expiresAt <= now) buckets.delete(key)
  }
  trimBuckets()
  lastSweepAt = now
}

function maybeSweep(now: number): void {
  // Full expiry scans are periodic. Capacity pressure only trims the oldest
  // keys, so a burst of unique keys cannot cause an O(n) scan per request.
  if (buckets.size > MAX_BUCKETS) {
    trimBuckets()
    lastSweepAt = now
    return
  }
  if (now - lastSweepAt >= BUCKET_SWEEP_INTERVAL_MS) {
    sweepBuckets(now)
  }
}

/** Read-only bucket count used by the regression test. */
export function rateLimitBucketCount(): number {
  return buckets.size
}

/**
 * Check (and record, when accepted) one request against a rate-limit bucket.
 * Synchronous and non-throwing — safe to call at the very top of a handler.
 */
export function checkRateLimit(req: Request, opts: RateLimitOptions): RateLimitResult {
  const now = Date.now()
  maybeSweep(now)

  const bucketKey = `${opts.key}:${clientIp(req)}`
  const bucket = buckets.get(bucketKey)
  const timestamps = bucket?.timestamps ?? []
  const inWindow = timestamps.filter((ts) => now - ts < opts.windowMs)

  if (inWindow.length >= opts.limit) {
    const oldestInWindow = inWindow[0]
    const retryAfterSeconds = Math.ceil((oldestInWindow + opts.windowMs - now) / 1000)
    buckets.delete(bucketKey)
    buckets.set(bucketKey, {
      timestamps: inWindow,
      expiresAt: inWindow[inWindow.length - 1] + opts.windowMs,
    })
    return { ok: false, retryAfterSeconds }
  }

  inWindow.push(now)
  buckets.delete(bucketKey)
  buckets.set(bucketKey, { timestamps: inWindow, expiresAt: now + opts.windowMs })
  return { ok: true }
}

/** Canonical 429 response with a Retry-After header (Turkish user-facing message). */
export function rateLimitResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    { error: 'Çok fazla istek gönderdiniz, kısa bir süre sonra tekrar deneyin.' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
  )
}
