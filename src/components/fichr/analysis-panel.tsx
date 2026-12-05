'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts'
import { Bot, CircleCheck, CircleMinus, Lightbulb, Loader2 } from 'lucide-react'
import { ApiError, useAnalyzeIdea } from '@/hooks/use-ideas'
import { useToast } from '@/hooks/use-toast'
import {
  bulletLines,
  errorMessage,
  formatDate,
} from '@/components/fichr/utils'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import type { IdeaDTO } from '@/lib/types'

function BulletSection({
  title,
  items,
  icon,
  iconClass,
}: {
  title: string
  items: string[]
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>
  iconClass: string
}) {
  const Icon = icon
  return (
    <div className="rounded-xl border border-border/70 bg-card p-4">
      <div className="flex items-center gap-2">
        <span className={`flex size-7 items-center justify-center rounded-md ${iconClass}`}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <h4 className="text-sm font-semibold">{title}</h4>
      </div>
      <ul className="mt-3 space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2 text-sm text-muted-foreground">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/60" aria-hidden="true" />
            <span className="leading-relaxed">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CriterionBar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold tabular-nums">{value}</span>
      </div>
      <Progress value={value} aria-label={label} />
    </div>
  )
}

export function AnalysisPanel({ idea }: { idea: IdeaDTO }) {
  const { toast } = useToast()
  const analyze = useAnalyzeIdea()
  const analysis = idea.analysis
  // Recharts measures the DOM with ResizeObserver — render after mount to
  // avoid SSR/hydration noise.
  const [chartReady, setChartReady] = React.useState(false)
  React.useEffect(() => setChartReady(true), [])

  async function startAnalysis() {
    try {
      await analyze.mutateAsync({ id: idea.id })
      toast({ title: 'Analiz tamamlandı', description: 'Fikrin puanları ve önerileri hazır.' })
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        toast({
          title: 'Analiz zaten mevcut',
          description: 'Bu fikir daha önce analiz edilmiş; mevcut değerlendirme gösteriliyor.',
        })
        return
      }
      toast({
        variant: 'destructive',
        title: 'Analiz tamamlanamadı',
        description: errorMessage(err),
      })
    }
  }

  if (!analysis) {
    return analyze.isPending ? (
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <div className="flex items-center gap-3">
          <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
          <p className="text-sm font-medium">
            Fichr analistin fikrini değerlendiriyor… (20-60 sn)
          </p>
        </div>
        <div className="relative h-2 overflow-hidden rounded-full bg-muted">
          <motion.div
            className="absolute inset-y-0 w-1/3 rounded-full bg-primary/70"
            initial={{ x: '-110%' }}
            animate={{ x: '330%' }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
          />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-full" />
        </div>
      </div>
    ) : (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary">
          <Bot className="size-6" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium">Bu fikir henüz analiz edilmedi</p>
        <p className="max-w-sm text-xs text-muted-foreground">
          Fichr fikrini yenilik, uygulanabilirlik, pazar potansiyeli ve risk
          açısından 100 üzerinden puanlar.
        </p>
        <Button
          onClick={startAnalysis}
          className="mt-1 h-11"
          disabled={analyze.isPending}
        >
          <Bot className="size-4" aria-hidden="true" />
          Analizi Başlat
        </Button>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-4"
    >
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-primary/25 bg-primary/5 p-5 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Genel Skor
          </p>
          <p className="text-5xl font-extrabold tabular-nums text-primary">
            {Math.round(analysis.score)}
            <span className="text-lg font-semibold text-muted-foreground">/100</span>
          </p>
          <p className="text-xs text-muted-foreground">
            Analiz tarihi: {formatDate(analysis.createdAt)}
          </p>
        </div>

        {/* Kriter radarı — 4 eksen; risk ters çevrilir (100 - risk) ki yukarı her zaman "daha iyi" olsun. */}
        <div className="rounded-xl border border-border/70 bg-card p-4 text-muted-foreground">
          <p className="text-center text-xs font-medium uppercase tracking-wide">
            Kriter Radarı
          </p>
          {chartReady ? (
            <div className="mt-1 h-[220px] w-full">
              <ResponsiveContainer width="100%" height={220}>
                <RadarChart
                  margin={{ top: 10, right: 30, bottom: 10, left: 30 }}
                  data={[
                    { k: 'Yenilik', deger: analysis.novelty },
                    { k: 'Uygulama', deger: analysis.feasibility },
                    { k: 'Pazar', deger: analysis.market },
                    {
                      k: 'Düşük Risk',
                      deger: Math.max(0, Math.min(100, 100 - analysis.risk)),
                    },
                  ]}
                  cx="50%"
                  cy="50%"
                  outerRadius="65%"
                >
                  <PolarGrid stroke="currentColor" strokeOpacity={0.25} />
                  <PolarAngleAxis
                    dataKey="k"
                    tick={{ fill: 'currentColor', fontSize: 11 }}
                  />
                  <PolarRadiusAxis
                    domain={[0, 100]}
                    tick={false}
                    axisLine={false}
                  />
                  <Radar
                    dataKey="deger"
                    stroke="#8b5cf6"
                    fill="#8b5cf6"
                    fillOpacity={0.25}
                    isAnimationActive={false}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div
              className="flex h-[220px] items-center justify-center text-xs"
              aria-hidden="true"
            >
              Grafik hazırlanıyor…
            </div>
          )}
          <p className="text-center text-[11px] text-muted-foreground">
            Değerler 0–100 arası
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <CriterionBar label="Yenilik" value={analysis.novelty} />
        <CriterionBar label="Uygulanabilirlik" value={analysis.feasibility} />
        <CriterionBar label="Pazar Potansiyeli" value={analysis.market} />
        <CriterionBar label="Risk (düşük iyi)" value={analysis.risk} />
      </div>

      <div className="rounded-xl border-l-4 border-primary bg-muted/50 p-4">
        <h4 className="text-sm font-semibold">Değerlendirme</h4>
        <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
          {analysis.verdict}
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <BulletSection
          title="Güçlü Yönler"
          items={bulletLines(analysis.strengths)}
          icon={CircleCheck}
          iconClass="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
        />
        <BulletSection
          title="Zayıf Yönler"
          items={bulletLines(analysis.weaknesses)}
          icon={CircleMinus}
          iconClass="bg-amber-500/15 text-amber-600 dark:text-amber-400"
        />
        <BulletSection
          title="Öneriler"
          items={bulletLines(analysis.suggestions)}
          icon={Lightbulb}
          iconClass="bg-violet-500/15 text-violet-600 dark:text-violet-300"
        />
      </div>
    </motion.div>
  )
}
