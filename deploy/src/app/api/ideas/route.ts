import { NextResponse } from 'next/server'
import { z } from 'zod'
import { db } from '@/lib/db'
import { rejectForeignOrigin } from '@/lib/csrf'
import { ideaInclude, serializeIdea } from '@/lib/serialize'

export const dynamic = 'force-dynamic'

const createIdeaSchema = z.object({
  title: z
    .string({ message: 'Başlık metin olmalı' })
    .trim()
    .min(3, 'Başlık en az 3 karakter olmalı')
    .max(120, 'Başlık en fazla 120 karakter olabilir'),
  description: z
    .string({ message: 'Açıklama metin olmalı' })
    .trim()
    .min(10, 'Açıklama en az 10 karakter olmalı')
    .max(4000, 'Açıklama en fazla 4000 karakter olabilir'),
  category: z.string().trim().min(1, 'Kategori boş olamaz').max(60, 'Kategori en fazla 60 karakter olabilir').optional(),
  tags: z.string().trim().max(300, 'Etiketler en fazla 300 karakter olabilir').optional(),
})

// GET /api/ideas — list all ideas, newest first, with all relations
export async function GET() {
  try {
    const ideas = await db.idea.findMany({
      orderBy: { createdAt: 'desc' },
      include: ideaInclude,
    })
    return NextResponse.json({ ideas: ideas.map(serializeIdea) })
  } catch (error) {
    console.error('[GET /api/ideas] failed:', error)
    return NextResponse.json({ error: 'Fikirler yüklenemedi, lütfen tekrar dene' }, { status: 500 })
  }
}

// POST /api/ideas — create a new idea (stage starts at SPARK)
export async function POST(request: Request) {
  const originError = rejectForeignOrigin(request)
  if (originError) return originError

  try {
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Geçersiz istek gövdesi' }, { status: 400 })
    }

    const parsed = createIdeaSchema.safeParse(body)
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Geçersiz veri gönderildi'
      return NextResponse.json({ error: message }, { status: 400 })
    }

    const { title, description, category, tags } = parsed.data
    const idea = await db.idea.create({
      data: {
        title,
        description,
        category: category ?? 'Genel',
        tags: tags ?? '',
        stage: 'SPARK',
      },
      include: ideaInclude,
    })
    return NextResponse.json({ idea: serializeIdea(idea) }, { status: 201 })
  } catch (error) {
    console.error('[POST /api/ideas] failed:', error)
    return NextResponse.json({ error: 'Fikir kaydedilemedi, lütfen tekrar dene' }, { status: 500 })
  }
}
