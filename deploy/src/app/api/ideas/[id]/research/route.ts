import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { chat, search, isLLMConfigured, isSearchConfigured } from '@/lib/llm'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'
import { ideaInclude, serializeIdea } from '@/lib/serialize'
import { stagesBefore } from '@/lib/types'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

type RouteContext = { params: Promise<{ id: string }> }

const researchBodySchema = z.object({
  query: z
    .string({ message: 'Arama sorgusu metin olmalı' })
    .trim()
    .min(1, 'Arama sorgusu boş olamaz')
    .max(300, 'Arama sorgusu en fazla 300 karakter olabilir')
    .optional(),
})

const SYSTEM_PROMPT = "Sen 'Fichr AI' platformunun araştırma analistisin. Türkçe yazarsın."

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

// POST /api/ideas/[id]/research — web_search + LLM Turkish summary, saves ResearchRun + Sources
export async function POST(request: Request, { params }: RouteContext) {
  // Arama/AI sağlayıcıları yapılandırılmamışsa kibar ve net mesajla erken çık
  if (!isSearchConfigured()) {
    return NextResponse.json(
      {
        error:
          'Canlı araştırma bu dağıtımda devre dışı: TAVILY_API_KEY tanımlı değil. Fikir ekleme, düzenleme ve föy indirme özellikleri çalışmaya devam ediyor.',
      },
      { status: 503 },
    )
  }
  if (!isLLMConfigured()) {
    return NextResponse.json(
      {
        error:
          'AI özeti bu dağıtımda devre dışı: AI_API_KEY tanımlı değil. Fikir ekleme, düzenleme ve föy indirme özellikleri çalışmaya devam ediyor.',
      },
      { status: 503 },
    )
  }

  const rl = await checkRateLimit(request, { key: 'research', limit: 8, windowMs: 60_000 })
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSeconds)

  try {
    const { id } = await params
    const idea = await db.idea.findUnique({ where: { id }, include: ideaInclude })
    if (!idea) {
      return NextResponse.json({ error: 'Fikir bulunamadı' }, { status: 404 })
    }

    let body: unknown = {}
    try {
      body = await request.json()
    } catch {
      // empty body is fine — use default query
    }
    const parsed = researchBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Geçersiz veri gönderildi'
      return NextResponse.json({ error: message }, { status: 400 })
    }

    const query = parsed.data.query ?? `${idea.title} ${idea.category} trendleri ve rakipler`

    // 1) Web search
    let results: Awaited<ReturnType<typeof search>> = []
    try {
      results = await search(query)
    } catch (error) {
      console.error(`[POST /api/ideas/${id}/research] web_search failed:`, error)
    }
    if (results.length === 0) {
      return NextResponse.json({ error: 'Araştırma sağlanamadı, lütfen tekrar dene' }, { status: 502 })
    }

    // 2) LLM Turkish summary over the top results
    const sources = results
      .slice(0, 8)
      .map((item) => ({
        title: clean(item.name),
        url: clean(item.url),
        snippet: clean(item.snippet),
        host: clean(item.host_name),
        date: clean(item.date),
      }))
      .filter((source) => source.title || source.url)

    const numbered = sources
      .map(
        (source, index) =>
          `${index + 1}. ${source.title || source.url} — ${source.host || 'bilinmeyen kaynak'}${source.date ? ` (${source.date})` : ''}\n   ${source.snippet || 'Özet yok'}`,
      )
      .join('\n')

    const userPrompt = [
      `Fikir: "${idea.title}"`,
      `Kategori: ${idea.category}`,
      `Açıklama: ${idea.description}`,
      '',
      `Arama sorgusu: "${query}"`,
      '',
      'Web araştırması sonuçları:',
      numbered,
      '',
      'Yukarıdaki bulgulara dayanarak Türkçe, 2 paragraflık bir özet yaz:',
      '1. paragraf: pazar durumu, trendler ve öne çıkan kaynaklar.',
      '2. paragraf: fikrin bu bulgular ışığında kısa değerlendirmesi.',
      'Sadece özeti yaz; başlık, selamlama veya ek açıklama ekleme.',
    ].join('\n')

    let summary = ''
    try {
      summary = await chat([
        { role: 'assistant', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ])
    } catch (error) {
      console.error(`[POST /api/ideas/${id}/research] summary LLM failed:`, error)
    }
    if (!summary.trim()) {
      return NextResponse.json({ error: 'Araştırma sağlanamadı, lütfen tekrar dene' }, { status: 502 })
    }

    // 3) Persist ResearchRun + Sources, advance stage (never downgrade)
    await db.researchRun.create({
      data: {
        ideaId: id,
        query,
        summary: summary.trim(),
        sources: {
          create: sources.map((source) => ({
            title: source.title,
            url: source.url,
            snippet: source.snippet.slice(0, 500),
            host: source.host,
            date: source.date,
          })),
        },
      },
    })

    await db.idea.updateMany({
      where: { id, stage: { in: stagesBefore('RESEARCHED') } },
      data: { stage: 'RESEARCHED' },
    })

    const fresh = await db.idea.findUnique({ where: { id }, include: ideaInclude })
    if (!fresh) {
      return NextResponse.json({ error: 'Fikir bulunamadı' }, { status: 404 })
    }
    return NextResponse.json({ idea: serializeIdea(fresh) })
  } catch (error) {
    console.error('[POST /api/ideas/[id]/research] failed:', error)
    return NextResponse.json({ error: 'Araştırma sağlanamadı, lütfen tekrar dene' }, { status: 502 })
  }
}
