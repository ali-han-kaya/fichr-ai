import { NextResponse } from 'next/server'

/**
 * Fichr AI — hibrit rate limiter (Upstash Redis varsa kalici, yoksa in-memory).
 *
 * 2026 Vercel best practice: serverless instance'lar arasi kalicilik icin
 * Upstash Redis (REST) kullan; env yoksa in-memory fallback belgeli kalir.
 * `@upstash/redis` opsiyonel — yoksa veya env eksikse sessizce fallback.
 *
 * Scope: LLM-backed routes (analyze / research / plan). CRUD limitsiz.
 */

export interface RateLimitOptions {
  key: string
  limit: number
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

function inMemoryCheck(bucketKey: string, opts: RateLimitOptions): RateLimitResult {
  const now = Date.now()
  maybeSweep(now)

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

/**
 * Kalici (Redis) denemesi — basarisizsa in-memory'e duser.
 * Her cagri `await` ile kullanilmali.
 */
export async function checkRateLimit(
  req: Request,
  opts: RateLimitOptions,
): Promise<RateLimitResult> {
  const bucketKey = `${opts.key}:${clientIp(req)}`
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN

  if (redisUrl && redisToken) {
    try {
      // Dinamik import — paket yoksa fallback'e dus
      const mod: unknown = await import('@upstash/redis').catch(() => null)
      const Redis = (mod as { Redis?: new (opts: { url: string; token: string }) => { incr: (k: string) => Promise<number>; expire: (k: string, s: number) => Promise<unknown>; ttl: (k: string) => Promise<number> } })?.Redis
      if (Redis) {
        const redis = new Redis({ url: redisUrl, token: redisToken })
        const windowSec = Math.ceil(opts.windowMs / 1000)
        const key = `fichr:rl:${bucketKey}`
        // INCR + EXPIRE atomic degil ama sliding-window icin yeterli
        const count = (await redis.incr(key)) as number
        if (count === 1) await redis.expire(key, windowSec)
        if (count > opts.limit) {
          const ttl = (await redis.ttl(key)) as number
          return { ok: false, retryAfterSeconds: ttl > 0 ? ttl : windowSec }
        }
        return { ok: true }
      }
    } catch {
      // Redis hatasinda sessizce in-memory'e dus
    }
  }
  return inMemoryCheck(bucketKey, opts)
}

/** Canonical 429 response with a Retry-After header (Turkish user-facing message). */
export function rateLimitResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    { error: 'Çok fazla istek gönderdiniz, kısa bir süre sonra tekrar deneyin.' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
  )
}
