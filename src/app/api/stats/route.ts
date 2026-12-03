import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { asStage } from '@/lib/serialize'
import { type Stage, type StatsDTO, STAGES } from '@/lib/types'

export const dynamic = 'force-dynamic'

// GET /api/stats — dashboard aggregates
export async function GET() {
  try {
    const [total, grouped, analyses, recentIdeas] = await Promise.all([
      db.idea.count(),
      db.idea.groupBy({ by: ['stage'], _count: { _all: true } }),
      db.analysis.findMany({ select: { score: true } }),
      db.idea.findMany({
        orderBy: { updatedAt: 'desc' },
        take: 5,
        select: { id: true, title: true, stage: true },
      }),
    ])

    const stageCounts = Object.fromEntries(STAGES.map((stage) => [stage, 0])) as Record<Stage, number>
    for (const group of grouped) {
      if ((STAGES as string[]).includes(group.stage)) {
        stageCounts[group.stage as Stage] = group._count._all
      }
    }

    const avgScore =
      analyses.length > 0
        ? Math.round(analyses.reduce((sum, item) => sum + item.score, 0) / analyses.length)
        : 0

    const stats: StatsDTO = {
      total,
      ready: stageCounts.READY,
      avgScore,
      stageCounts,
      recent: recentIdeas.map((idea) => ({
        id: idea.id,
        title: idea.title,
        stage: asStage(idea.stage),
      })),
    }

    return NextResponse.json({ stats })
  } catch (error) {
    console.error('[GET /api/stats] failed:', error)
    return NextResponse.json({ error: 'İstatistikler yüklenemedi, lütfen tekrar dene' }, { status: 500 })
  }
}
