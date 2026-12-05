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

const buckets = new Map<string, number[]>()

function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
}

function inMemoryCheck(bucketKey: string, opts: RateLimitOptions): RateLimitResult {
  const now = Date.now()
  const timestamps = buckets.get(bucketKey) ?? []
  const inWindow = timestamps.filter((ts) => now - ts < opts.windowMs)
  if (inWindow.length >= opts.limit) {
    const oldestInWindow = inWindow[0]
    const retryAfterSeconds = Math.ceil((oldestInWindow + opts.windowMs - now) / 1000)
    return { ok: false, retryAfterSeconds }
  }
  inWindow.push(now)
  buckets.set(bucketKey, inWindow)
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
