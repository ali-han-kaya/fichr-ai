import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { chat, isLLMConfigured } from '@/lib/llm'
import { checkRateLimit, rateLimitResponse } from '@/lib/rate-limit'
import { ideaInclude, serializeIdea } from '@/lib/serialize'
import { stagesBefore } from '@/lib/types'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

type RouteContext = { params: Promise<{ id: string }> }

const SYSTEM_PROMPT =
  "Sen 'Fichr AI' platformunun ürün stratejistisin. Türkçe, pragmatik, uygulanabilir planlar yazarsın. Markdown formatında döndür."

// POST /api/ideas/[id]/plan — requires an Analysis, LLM markdown plan, advances stage only forward
export async function POST(request: Request, { params }: RouteContext) {
  // AI sağlayıcısı yapılandırılmamışsa kibar ve net bir mesajla erken çık
  if (!isLLMConfigured()) {
    return NextResponse.json(
      {
        error:
          'AI plan üretimi bu dağıtımda devre dışı: AI_API_KEY tanımlı değil. Fikir ekleme, düzenleme ve föy indirme özellikleri çalışmaya devam ediyor.',
      },
      { status: 503 },
    )
  }

  const rl = await checkRateLimit(request, { key: 'plan', limit: 8, windowMs: 60_000 })
  if (!rl.ok) return rateLimitResponse(rl.retryAfterSeconds)

  try {
    const { id } = await params
    const idea = await db.idea.findUnique({ where: { id }, include: ideaInclude })
    if (!idea) {
      return NextResponse.json({ error: 'Fikir bulunamadı' }, { status: 404 })
    }
    if (!idea.analysis) {
      return NextResponse.json({ error: 'Önce fikrini analiz ettirmelisin' }, { status: 400 })
    }

    const { analysis } = idea
    const userPrompt = [
      `Fikir başlığı: "${idea.title}"`,
      `Kategori: ${idea.category}`,
      `Açıklama: ${idea.description}`,
      '',
      'Mevcut analiz puanları (0-100):',
      `- Genel puan: ${analysis.score}`,
      `- Yenilik: ${analysis.novelty}`,
      `- Uygulanabilirlik: ${analysis.feasibility}`,
      `- Pazar potansiyeli: ${analysis.market}`,
      `- Risk (düşük daha iyi): ${analysis.risk}`,
      '',
      `Analiz değerlendirmesi: ${analysis.verdict}`,
      analysis.strengths ? `Güçlü yönler:\n${analysis.strengths}` : null,
      analysis.weaknesses ? `Zayıf yönler:\n${analysis.weaknesses}` : null,
      analysis.suggestions ? `Öneriler:\n${analysis.suggestions}` : null,
      '',
      'Bu fikir için Türkçe, uygulanabilir bir aksiyon planı hazırla. Markdown biçiminde yaz ve şu bölümleri İÇERMEK ZORUNDASIN (tam bu başlıklarla):',
      '## MVP Tanımı',
      '## Hedef Kitle',
      '## 30/60/90 Gün Yol Haritası',
      '(bu bölümün altında ### 30 Gün, ### 60 Gün, ### 90 Gün olmak üzere 3 alt bölüm)',
      '## Gerekli Kaynaklar',
      '## Riskler ve Önlemler',
      'Her bölümde somut, ölçülebilir ve pragmatik maddeler kullan. Sadece planı döndür; giriş cümlesi veya kapanış ekleme.',
    ]
      .filter((line): line is string => line !== null)
      .join('\n')

    let content = ''
    try {
      content = await chat([
        { role: 'assistant', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ])
    } catch (error) {
      console.error(`[POST /api/ideas/${id}/plan] LLM failed:`, error)
    }
    if (!content.trim()) {
      return NextResponse.json({ error: 'Plan sağlanamadı, lütfen tekrar dene' }, { status: 502 })
    }

    await db.$transaction([
      db.plan.upsert({
        where: { ideaId: id },
        update: { content: content.trim() },
        create: { ideaId: id, content: content.trim() },
      }),
      db.idea.updateMany({
        where: { id, stage: { in: stagesBefore('READY') } },
        data: { stage: 'READY' },
      }),
    ])

    const fresh = await db.idea.findUnique({ where: { id }, include: ideaInclude })
    if (!fresh) {
      return NextResponse.json({ error: 'Fikir bulunamadı' }, { status: 404 })
    }
    return NextResponse.json({ idea: serializeIdea(fresh) })
  } catch (error) {
    console.error('[POST /api/ideas/[id]/plan] failed:', error)
    return NextResponse.json({ error: 'Plan sağlanamadı, lütfen tekrar dene' }, { status: 502 })
  }
}
