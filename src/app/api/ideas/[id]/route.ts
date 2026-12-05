import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { db } from '@/lib/db'
import { rejectForeignOrigin } from '@/lib/csrf'
import { ideaInclude, serializeIdea } from '@/lib/serialize'

export const dynamic = 'force-dynamic'

type RouteContext = { params: Promise<{ id: string }> }

const patchIdeaSchema = z
  .object({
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
    category: z
      .string({ message: 'Kategori metin olmalı' })
      .trim()
      .min(1, 'Kategori boş olamaz')
      .max(40, 'Kategori en fazla 40 karakter olabilir'),
    tags: z.string({ message: 'Etiketler metin olmalı' }).trim().max(200, 'Etiketler en fazla 200 karakter olabilir'),
  })
  .partial()
  .strict()

// GET /api/ideas/[id] — single idea with all relations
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
    return NextResponse.json({ idea: serializeIdea(idea) })
  } catch (error) {
    console.error('[GET /api/ideas/[id]] failed:', error)
    return NextResponse.json({ error: 'Fikir yüklenemedi, lütfen tekrar dene' }, { status: 500 })
  }
}

// DELETE /api/ideas/[id] — delete idea and (via cascade) all relations
export async function DELETE(request: Request, { params }: RouteContext) {
  const originError = rejectForeignOrigin(request)
  if (originError) return originError

  try {
    const { id } = await params
    const existing = await db.idea.findUnique({
      where: { id },
      select: { id: true },
    })
    if (!existing) {
      return NextResponse.json({ error: 'Fikir bulunamadı' }, { status: 404 })
    }
    await db.idea.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('[DELETE /api/ideas/[id]] failed:', error)
    return NextResponse.json({ error: 'Fikir silinemedi, lütfen tekrar dene' }, { status: 500 })
  }
}

// PATCH /api/ideas/[id] — partial update (title/description/category/tags), returns full idea
export async function PATCH(request: Request, { params }: RouteContext) {
  const originError = rejectForeignOrigin(request)
  if (originError) return originError

  try {
    const { id } = await params

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Geçersiz istek gövdesi' }, { status: 400 })
    }

    const parsed = patchIdeaSchema.safeParse(body)
    if (!parsed.success) {
      const first = parsed.error.issues[0]
      const message =
        first?.code === 'unrecognized_keys'
          ? 'Geçersiz veya bilinmeyen alan gönderildi'
          : (first?.message ?? 'Geçersiz veri gönderildi')
      return NextResponse.json({ error: message }, { status: 400 })
    }
    if (Object.keys(parsed.data).length === 0) {
      return NextResponse.json({ error: 'Güncellenecek alan yok' }, { status: 400 })
    }

    try {
      const idea = await db.idea.update({
        where: { id },
        data: parsed.data,
        include: ideaInclude,
      })
      return NextResponse.json({ idea: serializeIdea(idea) })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return NextResponse.json({ error: 'Fikir bulunamadı' }, { status: 404 })
      }
      throw error
    }
  } catch (error) {
    console.error('[PATCH /api/ideas/[id]] failed:', error)
    return NextResponse.json({ error: 'Fikir güncellenemedi, lütfen tekrar dene' }, { status: 500 })
  }
}
