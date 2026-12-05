import 'dotenv/config'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  // Neon pooled vs direct: CLI (migrate, db push) direkt baglanti ister (PgBouncer bypass)
  // Uygulama ise pooled URL ile adapter uzerinden baglanir (src/lib/db.ts)
  // 2026 Neon rehberi: https://neon.com/docs/guides/prisma (pooled -pooler vs direct)
  // DATABASE_URL_UNPOOLED yoksa generate asamasinda pooled fallback kullan (DB'ye baglanmaz)
  datasource: {
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? 'postgresql://user:pass@localhost:5432/db?sslmode=require',
  },
})
