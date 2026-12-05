import { existsSync, readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const standaloneServer = path.join(root, '.next', 'standalone', 'server.js')

if (!existsSync(standaloneServer)) {
  console.error('Standalone build not found. Run the build first (bun run build or npm run build).')
  process.exit(1)
}

/**
 * Next copies .env into .next/standalone/.env. The standalone server changes
 * its cwd to .next/standalone, so a relative Prisma SQLite URL would resolve
 * against the wrong directory. Resolve it against the schema directory in the
 * project root before spawning the server.
 */
function readEnvValue(file, key) {
  if (!existsSync(file)) return undefined
  const text = readFileSync(file, 'utf8')
  const match = text.match(new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=\\s*(.*)$`, 'm'))
  if (!match) return undefined

  const raw = match[1].trim()
  const quoted = raw.match(/^("|')([\s\S]*?)\1(?:\s+#.*)?$/)
  if (quoted) return quoted[2]
  return raw.replace(/\s+#.*$/, '').trim()
}

function resolveDatabaseUrl(value) {
  if (!value?.startsWith('file:')) return value

  const [filePath, query] = value.slice('file:'.length).split('?', 2)
  if (!filePath || path.isAbsolute(filePath)) return value

  const absolutePath = path.resolve(root, 'prisma', filePath)
  return `file:${absolutePath}${query ? `?${query}` : ''}`
}

const envFile = path.join(root, '.next', 'standalone', '.env')
const databaseUrl =
  process.env.DATABASE_URL ||
  readEnvValue(envFile, 'DATABASE_URL') ||
  readEnvValue(path.join(root, '.env'), 'DATABASE_URL')

if (databaseUrl) {
  process.env.DATABASE_URL = resolveDatabaseUrl(databaseUrl)
}

process.env.NODE_ENV = 'production'

const child = spawn(process.execPath, [standaloneServer], {
  cwd: root,
  env: process.env,
  stdio: 'inherit',
})

const forwardedSignals = ['SIGINT', 'SIGTERM', 'SIGHUP']
const signalHandlers = new Map()
for (const signal of forwardedSignals) {
  const handler = () => {
    if (!child.killed) child.kill(signal)
  }
  signalHandlers.set(signal, handler)
  process.on(signal, handler)
}

child.on('error', (error) => {
  console.error(error)
  process.exit(1)
})

child.on('exit', (code, signal) => {
  for (const [name, handler] of signalHandlers) process.off(name, handler)
  if (signal) {
    process.kill(process.pid, signal)
  } else {
    process.exit(code ?? 1)
  }
})
