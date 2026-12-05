import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { chat, extractJson, isLLMConfigured } from '@/lib/llm'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'
import { ideaInclude, serializeIdea } from '@/lib/serialize'
import { stagesBefore } from '@/lib/types'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

type RouteContext = { params: Promise<{ id: string }> }

interface RawAnalysis {
  score?: unknown
  novelty?: unknown
  feasibility?: unknown
  market?: unknown
  risk?: unknown
  verdict?: unknown
  strengths?: unknown
  weaknesses?: unknown
  suggestions?: unknown
}

interface NormalizedAnalysis {
  score: number
  novelty: number
  feasibility: number
  market: number
  risk: number
  verdict: string
  strengths: string
  weaknesses: string
  suggestions: string
}

const SYSTEM_PROMPT =
  "Sen 'Fichr AI' adlı platformun kıdemli bir fikir analistisin. Kullanıcının fikrini Türkçe, dürüst ve yapıcı biçimde değerlendirirsin. Sadece geçerli JSON döndür, başka hiçbir metin yazma."

function toScore(value: unknown): number | null {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value.replace(',', '.'))
        : NaN
  if (!Number.isFinite(num)) return null
  return Math.min(100, Math.max(0, Math.round(num)))
}

function toList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim())
  }
  if (typeof value === 'string' && value.trim()) return [value.trim()]
  return []
}

function toBullets(items: string[]): string {
  return items.length > 0 ? `- ${items.join('\n- ')}` : ''
}

function normalizeAnalysis(raw: RawAnalysis | null): NormalizedAnalysis | null {
  if (!raw || typeof raw !== 'object') return null
  const score = toScore(raw.score)
  const novelty = toScore(raw.novelty)
  const feasibility = toScore(raw.feasibility)
  const market = toScore(raw.market)
  const risk = toScore(raw.risk)
  const verdict = typeof raw.verdict === 'string' ? raw.verdict.trim() : ''
  if (score === null || novelty === null || feasibility === null || market === null || risk === null || !verdict) {
    return null
  }
  return {
    score,
    novelty,
    feasibility,
    market,
    risk,
    verdict,
    strengths: toBullets(toList(raw.strengths)),
    weaknesses: toBullets(toList(raw.weaknesses)),
    suggestions: toBullets(toList(raw.suggestions)),
  }
}

async function isForcedReanalysis(request: Request): Promise<boolean> {
  try {
    const body: unknown = await request.json()
    return typeof body === 'object' && body !== null && (body as { force?: unknown }).force === true
  } catch {
    return false
  }
}

function analysisExistsResponse() {
  return NextResponse.json(
    {
      error: 'Bu fikir zaten analiz edildi; yeniden analiz için force: true gönderin.',
      code: 'ANALYSIS_EXISTS',
    },
    { status: 409 },
  )
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002'
}

// POST /api/ideas/[id]/analyze — LLM scoring, saves Analysis, advances stage only forward
export async function POST(request: Request, { params }: RouteContext) {
  // AI sağlayıcısı yapılandırılmamışsa kibar ve net bir mesajla erken çık
  if (!isLLMConfigured()) {
    return NextResponse.json(
      {
        error:
          'AI analizi bu dağıtımda devre dışı: AI_API_KEY tanımlı değil. Fikir ekleme, düzenleme ve föy indirme özellikleri çalışmaya devam ediyor.',
      },
      { status: 503 },
    )
  }

  const rl = await checkRateLimit(request, { key: 'analyze', limit: 8, windowMs: 60_000 })
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSeconds)

  try {
    const { id } = await params
    const idea = await db.idea.findUnique({ where: { id }, include: ideaInclude })
    if (!idea) {
      return NextResponse.json({ error: 'Fikir bulunamadı' }, { status: 404 })
    }

    const force = await isForcedReanalysis(request)
    if (idea.analysis && !force) {
      return analysisExistsResponse()
    }

    const userPrompt = [
      `Fikir başlığı: "${idea.title}"`,
      `Kategori: ${idea.category}`,
      idea.tags ? `Etiketler: ${idea.tags}` : null,
      `Açıklama:\n${idea.description}`,
      '',
      'Bu fikri dürüst ve yapıcı biçimde değerlendir. Sadece ve sadece aşağıdaki yapıda geçerli bir JSON döndür; kod bloğu, açıklama veya başka hiçbir metin ekleme:',
      '{"score": <0-100 genel puan>, "novelty": <0-100 yenilik>, "feasibility": <0-100 uygulanabilirlik>, "market": <0-100 pazar potansiyeli>, "risk": <0-100 risk, düşük daha iyi>, "verdict": "<2-3 cümlelik Türkçe özet>", "strengths": ["<3-5 güçlü yön>"], "weaknesses": ["<3-5 zayıf yön>"], "suggestions": ["<3-5 somut öneri>"]}',
    ]
      .filter((line): line is string => line !== null)
      .join('\n')

    const messages = [
      { role: 'assistant' as const, content: SYSTEM_PROMPT },
      { role: 'user' as const, content: userPrompt },
    ]

    // Initial attempt + 2 retries before giving up.
    const MAX_ATTEMPTS = 3
    let analysis: NormalizedAnalysis | null = null
    for (let attempt = 1; attempt <= MAX_ATTEMPTS && !analysis; attempt++) {
      try {
        const content = await chat(messages)
        analysis = normalizeAnalysis(extractJson<RawAnalysis>(content))
        if (!analysis) {
          console.error(`[POST /api/ideas/${id}/analyze] attempt ${attempt}: unparseable LLM JSON`)
        }
      } catch (error) {
        console.error(`[POST /api/ideas/${id}/analyze] attempt ${attempt} failed:`, error)
      }
    }

    if (!analysis) {
      return NextResponse.json({ error: 'Analiz sağlanamadı, lütfen tekrar dene' }, { status: 502 })
    }

    try {
      await db.$transaction([
        force
          ? db.analysis.upsert({
              where: { ideaId: id },
              update: { ...analysis, createdAt: new Date() },
              create: { ideaId: id, ...analysis },
            })
          : db.analysis.create({ data: { ideaId: id, ...analysis } }),
        db.idea.updateMany({
          where: { id, stage: { in: stagesBefore('ANALYZED') } },
          data: { stage: 'ANALYZED' },
        }),
      ])
    } catch (error) {
      // Concurrent first analysis: the unique ideaId lets only one create win.
      if (!force && isUniqueViolation(error)) {
        return analysisExistsResponse()
      }
      throw error
    }

    const fresh = await db.idea.findUnique({ where: { id }, include: ideaInclude })
    if (!fresh) {
      return NextResponse.json({ error: 'Fikir bulunamadı' }, { status: 404 })
    }
    return NextResponse.json({ idea: serializeIdea(fresh) })
  } catch (error) {
    console.error('[POST /api/ideas/[id]/analyze] failed:', error)
    return NextResponse.json({ error: 'Analiz sağlanamadı, lütfen tekrar dene' }, { status: 502 })
  }
}
