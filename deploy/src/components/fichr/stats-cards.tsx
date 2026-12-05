'use client'

import { motion } from 'framer-motion'
import { Bot, Gauge, Lightbulb, Rocket } from 'lucide-react'
import { useStats } from '@/hooks/use-ideas'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

interface StatItem {
  label: string
  value: number | null
  suffix?: string
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>
  iconClass: string
}

export function StatsRow() {
  const { data: stats, isLoading } = useStats()

  const items: StatItem[] = [
    {
      label: 'Toplam Fikir',
      value: stats?.total ?? null,
      icon: Lightbulb,
      iconClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    },
    {
      label: 'Analiz Edilen',
      value: stats?.stageCounts?.ANALYZED ?? null,
      icon: Bot,
      iconClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
    },
    {
      label: 'Aksiyona Hazır',
      value: stats?.ready ?? null,
      icon: Rocket,
      iconClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'Ortalama Skor',
      value:
        typeof stats?.avgScore === 'number' ? Math.round(stats.avgScore) : null,
      suffix: '/100',
      icon: Gauge,
      iconClass: 'bg-primary/15 text-primary',
    },
  ]

  return (
    <section
      aria-label="İstatistikler"
      className="mx-auto w-full max-w-6xl px-4 pt-8 sm:px-6"
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {items.map((item, i) => {
          const Icon = item.icon
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: Math.min(i, 6) * 0.04 }}
            >
              <Card className="h-full">
                <CardContent className="flex items-center gap-3 p-4">
                  <span
                    className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${item.iconClass}`}
                  >
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    {isLoading ? (
                      <>
                        <Skeleton className="h-6 w-10" />
                        <Skeleton className="mt-1 h-3 w-20" />
                      </>
                    ) : (
                      <>
                        <p className="text-xl font-bold leading-tight tabular-nums">
                          {item.value ?? '—'}
                          {item.suffix && item.value !== null && (
                            <span className="text-sm font-medium text-muted-foreground">
                              {item.suffix}
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.label}
                        </p>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )
        })}
      </div>
    </section>
  )
}
