import { PrismaClient } from '@prisma/client'
import { PrismaNeon } from '@prisma/adapter-neon'

// Vercel + Neon (pooled) — adapter WebSocket uzerinden pooled URL ile calisir.
// UNPOOLED URL sadece CLI (prisma.config.ts) icin kullanilir.
// Bknz: neon.com/docs/guides/prisma + 2026 Vercel security checklist.

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

function createClient(): PrismaClient {
  const url = process.env.DATABASE_URL
  if (!url) {
    // Build-time'da DATABASE_URL yoksa (Vercel build log) adapter kurma —
    // Prisma generate fazinda DB'ye baglanilmaz; runtime'da hata verilir.
    return new PrismaClient({ log: ['warn', 'error'] }) as unknown as PrismaClient
  }
  const adapter = new PrismaNeon({ connectionString: url })
  return new PrismaClient({ adapter, log: ['warn', 'error'] })
}

export const db =
  globalForPrisma.prisma ??
  createClient()

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
