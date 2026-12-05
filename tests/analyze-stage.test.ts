import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { PrismaClient } from '@prisma/client'
import { stagesBefore } from '../src/lib/types'
import { stagesBefore as deployStagesBefore } from '../deploy/src/lib/types'

const root = process.cwd()
const tempDir = mkdtempSync(path.join(tmpdir(), 'fichr-analyze-stage-'))
const dbPath = path.join(tempDir, 'test.db')
const configPath = path.join(tempDir, '.z-ai-config')
let mock: ReturnType<typeof createServer> | undefined
let db: PrismaClient | undefined

try {
  // Both copies must agree that READY is not a source for ANALYZED.
  assert.deepEqual(stagesBefore('ANALYZED'), ['SPARK', 'RESEARCHED'])
  assert.deepEqual(deployStagesBefore('ANALYZED'), ['SPARK', 'RESEARCHED'])
  for (const route of ['src', 'deploy/src']) {
    const source = readFileSync(
      path.join(root, route, 'app', 'api', 'ideas', '[id]', 'analyze', 'route.ts'),
      'utf8',
    )
    assert.match(source, /stagesBefore\('ANALYZED'\)/)
  }

  process.env.DATABASE_URL = `file:${dbPath}`
  const prismaBin = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'prisma.cmd' : 'prisma')
  execFileSync(prismaBin, ['db', 'push', '--skip-generate'], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: `file:${dbPath}` },
    stdio: 'pipe',
  })

  mock = createServer((request, response) => {
    if (request.url?.endsWith('/chat/completions')) {
      response.writeHead(200, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify({
        choices: [{
          message: {
            content: JSON.stringify({
              score: 88,
              novelty: 90,
              feasibility: 85,
              market: 80,
              risk: 20,
              verdict: 'Yeniden analiz edildi.',
              strengths: ['güçlü'],
              weaknesses: ['zayıf'],
              suggestions: ['öneri'],
            }),
          },
        }],
      }))
      return
    }
    response.writeHead(404)
    response.end('not found')
  })
  await new Promise<void>((resolve, reject) => {
    mock!.once('error', reject)
    mock!.listen(0, '127.0.0.1', () => resolve())
  })
  const address = mock.address()
  if (!address || typeof address === 'string') throw new Error('mock server address unavailable')
  writeFileSync(configPath, JSON.stringify({ baseUrl: `http://127.0.0.1:${address.port}`, apiKey: 'test' }))
  process.chdir(tempDir)

  db = new PrismaClient()
  const idea = await db.idea.create({
    data: {
      title: 'READY planlı fikir',
      description: 'Plan ve analiz mevcut; yeniden analiz aşamayı düşürmemeli.',
      category: 'Test',
      stage: 'READY',
      analysis: {
        create: {
          score: 55,
          novelty: 50,
          feasibility: 60,
          market: 55,
          risk: 40,
          verdict: 'önceki analiz',
          strengths: '- eski güçlü',
          weaknesses: '- eski zayıf',
          suggestions: '- eski öneri',
        },
      },
      plan: { create: { content: '## MVP Tanımı\nplan' } },
    },
  })

  const { POST } = await import('../src/app/api/ideas/[id]/analyze/route')

  const withoutForce = await POST(
    new Request(`http://localhost/api/ideas/${idea.id}/analyze`, { method: 'POST' }),
    { params: Promise.resolve({ id: idea.id }) },
  )
  const withoutForceBody = await withoutForce.json()
  const afterWithoutForce = await db.idea.findUnique({
    where: { id: idea.id },
    include: { analysis: true, plan: true },
  })

  assert.equal(withoutForce.status, 409)
  assert.equal(withoutForceBody.code, 'ANALYSIS_EXISTS')
  assert.equal(afterWithoutForce?.stage, 'READY')
  assert.equal(afterWithoutForce?.analysis?.score, 55)

  const withForce = await POST(
    new Request(`http://localhost/api/ideas/${idea.id}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: true }),
    }),
    { params: Promise.resolve({ id: idea.id }) },
  )
  const withForceBody = await withForce.json()
  const afterForce = await db.idea.findUnique({
    where: { id: idea.id },
    include: { analysis: true, plan: true },
  })

  assert.equal(withForce.status, 200)
  assert.equal(withForceBody.idea.stage, 'READY')
  assert.equal(afterForce?.stage, 'READY')
  assert.equal(afterForce?.analysis?.score, 88)
  assert.equal(afterForce?.analysis?.verdict, 'Yeniden analiz edildi.')
  assert.equal(afterForce?.plan?.content, '## MVP Tanımı\nplan')

  process.stdout.write('analyze stage regression: PASS\n')
} finally {
  process.chdir(root)
  await db?.$disconnect()
  if (mock?.listening) await new Promise<void>((resolve) => mock!.close(() => resolve()))
  rmSync(tempDir, { recursive: true, force: true })
}
