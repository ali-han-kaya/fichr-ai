'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import { RefreshCw, Search, Sparkles } from 'lucide-react'
import { useIdeas } from '@/hooks/use-ideas'
import { IdeaCard } from '@/components/fichr/idea-card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { Stage } from '@/lib/types'

type StageFilter = 'ALL' | Stage
type SortMode = 'newest' | 'score'

const STAGE_FILTER_LABELS: Record<StageFilter, string> = {
  ALL: 'Tümü',
  SPARK: 'Kıvılcım',
  RESEARCHED: 'Araştırıldı',
  ANALYZED: 'Analiz Edildi',
  READY: 'Aksiyona Hazır',
}

export function IdeaList({
  selectedId,
  onSelect,
}: {
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const { data: ideas, isLoading, isError, refetch, isRefetching } = useIdeas()
  const [search, setSearch] = React.useState('')
  // Defer heavy filtering so typing stays snappy on long lists (v2 perf).
  const deferredSearch = React.useDeferredValue(search)
  const [stageFilter, setStageFilter] = React.useState<StageFilter>('ALL')
  const [sort, setSort] = React.useState<SortMode>('newest')

  const filtered = React.useMemo(() => {
    const list = ideas ?? []
    const q = deferredSearch.trim().toLocaleLowerCase('tr')
    const result = list.filter((idea) => {
      const matchesStage = stageFilter === 'ALL' || idea.stage === stageFilter
      if (!matchesStage) return false
      if (!q) return true
      const haystack = `${idea.title} ${idea.tags ?? ''}`.toLocaleLowerCase('tr')
      return haystack.includes(q)
    })
    if (sort === 'score') {
      result.sort(
        (a, b) =>
          (b.analysis?.score ?? -1) - (a.analysis?.score ?? -1) ||
          b.createdAt.localeCompare(a.createdAt)
      )
    }
    return result
  }, [ideas, deferredSearch, stageFilter, sort])

  return (
    <section aria-label="Fikir listesi" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Başlık veya etiket ara…"
            aria-label="Fikirlerde ara"
            className="h-11 pl-9"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor="stage-filter" className="sr-only">
              Aşama filtresi
            </Label>
            <Select
              value={stageFilter}
              onValueChange={(v) => setStageFilter(v as StageFilter)}
            >
              <SelectTrigger id="stage-filter" className="h-10 w-full">
                <SelectValue placeholder="Aşama" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(STAGE_FILTER_LABELS) as StageFilter[]).map((s) => (
                  <SelectItem key={s} value={s}>
                    {STAGE_FILTER_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="sort-mode" className="sr-only">
              Sıralama
            </Label>
            <Select
              value={sort}
              onValueChange={(v) => setSort(v as SortMode)}
            >
              <SelectTrigger id="sort-mode" className="h-10 w-full">
                <SelectValue placeholder="Sıralama" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">En yeni</SelectItem>
                <SelectItem value="score">En yüksek skor</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="max-h-[540px] overflow-y-auto fichr-scroll pr-1">
        {isLoading ? (
          <div className="space-y-2" aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <p className="text-sm font-medium">
              Fikirler yüklenemedi
            </p>
            <p className="text-xs text-muted-foreground">
              Sunucuya şu anda ulaşılamıyor. Bağlantını kontrol et ya da tekrar
              dene.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="h-10"
              onClick={() => refetch()}
              disabled={isRefetching}
            >
              <RefreshCw
                className={`size-4 ${isRefetching ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Tekrar Dene
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          (ideas?.length ?? 0) === 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-8 text-center"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Sparkles className="size-6" aria-hidden="true" />
              </span>
              <p className="text-sm font-medium">Henüz fikir yok</p>
              <p className="text-xs text-muted-foreground">
                İlk kıvılcımını yukarıdaki formu doldurarak yakala.
              </p>
            </motion.div>
          ) : (
            <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              Aramanla eşleşen fikir bulunamadı.
            </div>
          )
        ) : (
          <ul className="space-y-2" aria-live="polite">
            {filtered.map((idea, i) => (
              <li key={idea.id}>
                <IdeaCard
                  idea={idea}
                  index={i}
                  active={idea.id === selectedId}
                  onSelect={onSelect}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {!isLoading && !isError && (
        <p className="text-xs text-muted-foreground">
          {filtered.length} fikir
          {filtered.length !== (ideas?.length ?? 0) &&
            ` (toplam ${ideas?.length ?? 0})`}
        </p>
      )}
    </section>
  )
}
