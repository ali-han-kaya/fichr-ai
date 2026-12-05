import assert from 'node:assert/strict'

export interface RateLimitOptions {
  key: string
  limit: number
  windowMs: number
}

export interface RateLimitResult {
  ok: boolean
  retryAfterSeconds?: number
}

export type RateLimitCheck = (
  request: Request,
  options: RateLimitOptions,
) => RateLimitResult | Promise<RateLimitResult>

export interface RateLimitImplementation {
  name: string
  check: RateLimitCheck
  bucketCount: () => number
}

function request(xff: string | null, extra: Record<string, string> = {}): Request {
  const headers: Record<string, string> = { ...extra }
  if (xff !== null) headers['x-forwarded-for'] = xff
  return new Request('http://localhost/api/test', { headers })
}

function key(name: string): string {
  return `${name}-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export async function runRateLimitSuite(implementations: RateLimitImplementation[]): Promise<void> {
  delete process.env.UPSTASH_REDIS_REST_URL
  delete process.env.UPSTASH_REDIS_REST_TOKEN

  for (const implementation of implementations) {
    const { name, check, bucketCount } = implementation

    // No TRUSTED_PROXY_HOPS: fail closed, so a forged XFF cannot create a
    // second bucket and bypass the limit.
    delete process.env.TRUSTED_PROXY_HOPS
    process.env.VERCEL = ''
    const failClosedKey = key(`${name}-fail-closed`)
    assert.equal((await check(request('198.51.100.1'), { key: failClosedKey, limit: 1, windowMs: 60_000 })).ok, true)
    assert.equal((await check(request('198.51.100.2'), { key: failClosedKey, limit: 1, windowMs: 60_000 })).ok, false)

    // One trusted hop: different spoofed leftmost values share the rightmost
    // address, while a different trusted hop gets its own bucket.
    process.env.TRUSTED_PROXY_HOPS = '1'
    const hopKey = key(`${name}-hop`)
    assert.equal((await check(request('198.51.100.10, 203.0.113.7'), { key: hopKey, limit: 1, windowMs: 60_000 })).ok, true)
    assert.equal((await check(request('198.51.100.11, 203.0.113.7'), { key: hopKey, limit: 1, windowMs: 60_000 })).ok, false)
    assert.equal((await check(request('198.51.100.12, 203.0.113.8'), { key: hopKey, limit: 1, windowMs: 60_000 })).ok, true)

    // Two trusted hops: the second entry from the right is the client.
    process.env.TRUSTED_PROXY_HOPS = '2'
    const twoHopKey = key(`${name}-two-hop`)
    assert.equal((await check(request('spoof-a, 203.0.113.30, 10.0.0.1'), { key: twoHopKey, limit: 1, windowMs: 60_000 })).ok, true)
    assert.equal((await check(request('spoof-b, 203.0.113.30, 10.0.0.1'), { key: twoHopKey, limit: 1, windowMs: 60_000 })).ok, false)

    // Vercel's platform header wins over a forged x-forwarded-for.
    process.env.VERCEL = '1'
    delete process.env.TRUSTED_PROXY_HOPS
    const vercelKey = key(`${name}-vercel`)
    assert.equal((await check(request('spoof-a', { 'x-vercel-forwarded-for': '203.0.113.40' }), { key: vercelKey, limit: 1, windowMs: 60_000 })).ok, true)
    assert.equal((await check(request('spoof-b', { 'x-vercel-forwarded-for': '203.0.113.40' }), { key: vercelKey, limit: 1, windowMs: 60_000 })).ok, false)

    // An idle bucket must be removed by the periodic sweep, not merely ignored
    // when its key is reused. Advance a fake clock by one sweep interval.
    process.env.VERCEL = ''
    process.env.TRUSTED_PROXY_HOPS = '1'
    const realNow = Date.now
    let fakeNow = realNow()
    const baseCount = bucketCount()
    try {
      Date.now = () => fakeNow
      const idleKey = key(`${name}-idle`)
      assert.equal((await check(request('203.0.113.60'), { key: idleKey, limit: 1, windowMs: 1_000 })).ok, true)
      assert.equal(bucketCount(), baseCount + 1)

      fakeNow += 31_000
      const sweepKey = key(`${name}-sweep`)
      assert.equal((await check(request('203.0.113.61'), { key: sweepKey, limit: 1, windowMs: 1_000 })).ok, true)
      assert.equal(bucketCount(), baseCount + 1, 'expired bucket should be deleted by the sweep')
    } finally {
      Date.now = realNow
    }

    // The hard cap evicts the least-recently-used bucket instead of growing
    // the map forever; the old IP can then be seen again.
    const capKey = key(`${name}-cap`)
    const oldIp = '203.0.113.250'
    assert.equal((await check(request(oldIp), { key: capKey, limit: 1, windowMs: 60_000 })).ok, true)
    for (let index = 0; index < 10_001; index++) {
      const ip = `10.0.${Math.floor(index / 256)}.${index % 256}`
      const result = await check(request(ip), { key: `${capKey}-${index}`, limit: 1, windowMs: 60_000 })
      assert.equal(result.ok, true, `${name}: cap request ${index} should pass`)
    }
    assert.equal((await check(request(oldIp), { key: capKey, limit: 1, windowMs: 60_000 })).ok, true)
  }

  process.stdout.write('rate-limit regression: PASS\n')
}
