import { z } from 'zod'

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL zorunlu — Vercel Storage → Neon pooled URL'),
  DATABASE_URL_UNPOOLED: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  AI_BASE_URL: z.string().optional(),
  AI_MODEL: z.string().optional(),
  TAVILY_API_KEY: z.string().optional(),
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(20).default(0),
  VERCEL_ENV: z.enum(['production', 'preview', 'development']).optional(),
})

export type Env = z.infer<typeof envSchema>

let cached: Env | null = null

export function getEnv(): Env {
  if (cached) return cached
  const parsed = envSchema.safeParse(process.env)
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    // Build-time'da NEXT_PUBLIC_* yokken panic yapma — sadece logla
    console.warn(`[env] dogrulama uyarisi: ${msg}`)
    // En azindan ham process.env'i dondur, cagri tarafi kendi kontrolunu yapar
    cached = process.env as unknown as Env
    return cached
  }
  cached = parsed.data
  return cached
}
