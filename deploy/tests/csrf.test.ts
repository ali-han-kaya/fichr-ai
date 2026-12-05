import assert from 'node:assert/strict'
import { rejectForeignOrigin } from '../src/lib/csrf'
import { POST as createIdea } from '../src/app/api/ideas/route'
import { DELETE as deleteIdea, PATCH as patchIdea } from '../src/app/api/ideas/[id]/route'
import { POST as analyzeIdea } from '../src/app/api/ideas/[id]/analyze/route'
import { POST as researchIdea } from '../src/app/api/ideas/[id]/research/route'
import { POST as planIdea } from '../src/app/api/ideas/[id]/plan/route'

const requestUrl = 'http://localhost:3000/api/ideas'
const routeParams = { params: Promise.resolve({ id: 'csrf-test-id' }) }

function requestWithOrigin(origin?: string) {
  const headers = new Headers()
  if (origin !== undefined) headers.set('Origin', origin)
  return new Request(requestUrl, { method: 'POST', headers })
}

assert.equal(rejectForeignOrigin(requestWithOrigin('http://localhost:3000')), null)
assert.equal(rejectForeignOrigin(requestWithOrigin()), null)

const foreign = rejectForeignOrigin(requestWithOrigin('https://evil.example'))
assert.ok(foreign)
assert.equal(foreign.status, 403)
assert.equal((await foreign.json()).code, 'CSRF_ORIGIN_MISMATCH')

const spoofedProxy = rejectForeignOrigin(
  new Request('https://fichr.example/api/ideas', {
    method: 'POST',
    headers: {
      Origin: 'https://evil.example',
      'x-forwarded-host': 'evil.example',
      'x-forwarded-proto': 'https',
    },
  }),
)
assert.ok(spoofedProxy, 'spoofed proxy headers must not bypass the origin check')
assert.equal(spoofedProxy.status, 403)

const localStandalone = rejectForeignOrigin(
  new Request('http://0.0.0.0:3138/api/ideas', {
    method: 'POST',
    headers: { Origin: 'http://localhost:3138', Host: 'localhost:3138' },
  }),
)
assert.equal(localStandalone, null)

const spoofedHost = rejectForeignOrigin(
  new Request('http://0.0.0.0:3138/api/ideas', {
    method: 'POST',
    headers: { Origin: 'https://evil.example', Host: 'evil.example' },
  }),
)
assert.ok(spoofedHost, 'an arbitrary Host must not bypass the origin check')
assert.equal(spoofedHost.status, 403)

const mutations = [
  ['POST /api/ideas', createIdea, requestWithOrigin('https://evil.example')],
  ['PATCH /api/ideas/[id]', patchIdea, requestWithOrigin('https://evil.example')],
  ['DELETE /api/ideas/[id]', deleteIdea, requestWithOrigin('https://evil.example')],
  ['POST /api/ideas/[id]/analyze', analyzeIdea, requestWithOrigin('https://evil.example')],
  ['POST /api/ideas/[id]/research', researchIdea, requestWithOrigin('https://evil.example')],
  ['POST /api/ideas/[id]/plan', planIdea, requestWithOrigin('https://evil.example')],
] as const

for (const [name, handler, request] of mutations) {
  const response =
    name === 'POST /api/ideas'
      ? await handler(request)
      : await handler(request, routeParams)
  assert.equal(response.status, 403, `${name} should reject a foreign origin`)
}

// A same-origin request must pass the guard and reach normal body validation.
assert.equal((await createIdea(requestWithOrigin('http://localhost:3000'))).status, 400)

process.stdout.write('deploy csrf origin regression: PASS\n')
