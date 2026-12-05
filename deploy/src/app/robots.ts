import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://fichr-ai.vercel.app'
  const isProd = process.env.VERCEL_ENV === 'production'
  if (!isProd) {
    return {
      rules: { userAgent: '*', disallow: '/' },
      host: base,
    }
  }
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  }
}
