import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { ideaInclude, serializeIdea } from '@/lib/serialize'
import type { IdeaDTO } from '@/lib/types'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

const STAGE_TR: Record<string, string> = {
  SPARK: 'Kıvılcım',
  RESEARCHED: 'Araştırıldı',
  ANALYZED: 'Analiz Edildi',
  READY: 'Aksiyona Hazır',
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Stored bullet fields use "- x\n- y"; split them back into plain lines. */
function toBulletLines(stored: string): string[] {
  return stored
    .split('\n')
    .map((line) => line.replace(/^-\s*/, '').trim())
    .filter((line) => line.length > 0)
}

function bulletsMarkdown(lines: string[]): string {
  return lines.length > 0 ? lines.map((line) => `- ${line}`).join('\n') : '—'
}

/**
 * Slugify an idea title for the download filename.
 * Turkish characters are mapped first (before lowercasing — JS lowercases
 * 'İ' into 'i' + a combining dot, which would otherwise survive as two chars).
 */
function slugifyTitle(title: string): string {
  const trMap: Record<string, string> = {
    ş: 's',
    Ş: 's',
    ı: 'i',
    İ: 'i',
    ğ: 'g',
    Ğ: 'g',
    ü: 'u',
    Ü: 'u',
    ö: 'o',
    Ö: 'o',
    ç: 'c',
    Ç: 'c',
  }
  const slug = title
    .replace(/[şŞıİğĞüÜöÖçÇ]/g, (ch) => trMap[ch] ?? ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '')
  return slug || 'fikir'
}

function buildDossier(idea: IdeaDTO): string {
  const lines: string[] = []

  lines.push(`# ${idea.title}`)
  lines.push('')
  lines.push(
    `> Aşama: ${STAGE_TR[idea.stage] ?? idea.stage} · Kategori: ${idea.category || '—'} · Etiketler: ${idea.tags || '—'}`,
  )
  lines.push(`> Oluşturuldu: ${formatDate(idea.createdAt)} · Güncellendi: ${formatDate(idea.updatedAt)}`)
  lines.push('')

  lines.push('## Fikir')
  lines.push('')
  lines.push(idea.description)
  lines.push('')

  lines.push('## AI Analizi')
  lines.push('')
  if (idea.analysis) {
    const { analysis } = idea
    lines.push(
      `- Genel Skor: ${analysis.score}/100 · Yenilik: ${analysis.novelty} · Uygulanabilirlik: ${analysis.feasibility} · Pazar: ${analysis.market} · Risk: ${analysis.risk}`,
    )
    lines.push('')
    lines.push(`**Değerlendirme:** ${analysis.verdict}`)
    lines.push('')
    lines.push(`**Güçlü Yönler:**`)
    lines.push(bulletsMarkdown(toBulletLines(analysis.strengths)))
    lines.push('')
    lines.push(`**Zayıf Yönler:**`)
    lines.push(bulletsMarkdown(toBulletLines(analysis.weaknesses)))
    lines.push('')
    lines.push(`**Öneriler:**`)
    lines.push(bulletsMarkdown(toBulletLines(analysis.suggestions)))
    lines.push('')
  } else {
    lines.push('_Henüz analiz edilmedi._')
    lines.push('')
  }

  lines.push('## Araştırmalar')
  lines.push('')
  if (idea.research.length > 0) {
    for (const run of idea.research) {
      lines.push(`### ${run.query} (${formatDate(run.createdAt)})`)
      lines.push('')
      lines.push(run.summary)
      lines.push('')
      lines.push('Kaynaklar:')
      if (run.sources.length > 0) {
        for (const source of run.sources) {
          const meta = [source.host, source.date].filter((part) => part.length > 0).join(', ')
          lines.push(`- [${source.title || source.url}](${source.url})${meta ? ` — ${meta}` : ''}`)
        }
      } else {
        lines.push('—')
      }
      lines.push('')
    }
  } else {
    lines.push('_Henüz araştırma yapılmadı._')
    lines.push('')
  }

  lines.push('## Aksiyon Planı')
  lines.push('')
  if (idea.plan) {
    lines.push(idea.plan.content)
  } else {
    lines.push('_Henüz plan oluşturulmadı._')
  }

  return `${lines.join('\n').trimEnd()}\n`
}

// GET /api/ideas/[id]/export — full Turkish markdown dossier (pure string building, no LLM)
export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { id } = await params
    const idea = await db.idea.findUnique({
      where: { id },
      include: ideaInclude,
    })
    if (!idea) {
      return NextResponse.json({ error: 'Fikir bulunamadı' }, { status: 404 })
    }

    const dto = serializeIdea(idea)
    const markdown = buildDossier(dto)
    const filename = `fichr-${slugifyTitle(dto.title)}.md`

    return NextResponse.json({ markdown, filename })
  } catch (error) {
    console.error('[GET /api/ideas/[id]/export] failed:', error)
    return NextResponse.json({ error: 'Dışa aktarma hazırlanamadı, lütfen tekrar dene' }, { status: 500 })
  }
}
