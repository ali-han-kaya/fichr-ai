import { NextResponse } from 'next/server'

/**
 * Fichr AI — tiny in-memory sliding-window rate limiter (no dependencies).
 *
 * Scope: protects the LLM-backed routes (analyze / research / plan) from abuse.
 * CRUD endpoints on /api/ideas intentionally stay unlimited.
 *
 * How it works:
 * - One bucket per `${key}:${clientIp}` (clientIp from x-forwarded-for, fallback 'local').
 * - Each bucket stores the timestamps of accepted requests.
 * - On every check, expired timestamps (older than windowMs) are pruned; if the
 *   remaining count already reached `limit`, the request is rejected with the
 *   seconds remaining until the oldest in-window timestamp leaves the window.
 *
 * Note: state lives in module memory (per server process) — resets on restart.
 * Deliberately simple; good enough for a single-instance deployment.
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

const buckets = new Map<string, number[]>()

function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
}

/**
 * Check (and record, when accepted) one request against a rate-limit bucket.
 * Synchronous and non-throwing — safe to call at the very top of a handler.
 */
export function checkRateLimit(req: Request, opts: RateLimitOptions): RateLimitResult {
  const now = Date.now()
  const bucketKey = `${opts.key}:${clientIp(req)}`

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

/** Canonical 429 response with a Retry-After header (Turkish user-facing message). */
export function rateLimitResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    { error: 'Çok fazla istek gönderdiniz, kısa bir süre sonra tekrar deneyin.' },
    { status: 429, headers: { 'Retry-After': String(retryAfterSeconds) } },
  )
}
