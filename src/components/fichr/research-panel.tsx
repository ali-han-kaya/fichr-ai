'use client'

import * as React from 'react'
import { motion } from 'framer-motion'
import { ExternalLink, Globe, Loader2 } from 'lucide-react'
import { useResearchIdea } from '@/hooks/use-ideas'
import { useToast } from '@/hooks/use-toast'
import { errorMessage, formatDate, formatRelative } from '@/components/fichr/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import type { IdeaDTO } from '@/lib/types'

export function ResearchPanel({ idea }: { idea: IdeaDTO }) {
  const { toast } = useToast()
  const research = useResearchIdea()
  const [query, setQuery] = React.useState(idea.title)

  async function startResearch() {
    try {
      await research.mutateAsync({
        id: idea.id,
        query: query.trim() || undefined,
      })
      toast({
        title: 'Araştırma tamamlandı',
        description: 'Özet ve kaynaklar hazır.',
      })
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Araştırma tamamlanamadı',
        description: errorMessage(err),
      })
    }
  }

  const runs = idea.research ?? []

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="research-query">Arama Sorgusu</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="research-query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ne araştırılsın?"
            className="h-11 flex-1"
          />
          <Button
            onClick={startResearch}
            className="h-11"
            disabled={research.isPending}
          >
            {research.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Globe className="size-4" aria-hidden="true" />
            )}
            {research.isPending ? 'Web taranıyor…' : 'Canlı Araştırma Başlat'}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Fichr web'deki güncel kaynakları tarar ve Türkçe bir özet çıkarır
          (20-40 sn).
        </p>
      </div>

      {research.isPending && (
        <div
          className="space-y-2 rounded-xl border border-dashed p-4"
          aria-busy="true"
          aria-live="polite"
        >
          <div className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
            <p className="text-sm font-medium">Web taranıyor…</p>
          </div>
          <div className="space-y-1.5">
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
          </div>
        </div>
      )}

      {runs.length === 0 && !research.isPending ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed py-8 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
            <Globe className="size-6" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium">Henüz araştırma yok</p>
          <p className="max-w-sm text-xs text-muted-foreground">
            Fikrini gerçek dünyada doğrula; kaynaklar burada listelenecek.
          </p>
        </div>
      ) : (
        runs.map((run, i) => (
          <motion.article
            key={`${run.createdAt}-${i}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="rounded-xl border border-border/70 bg-card p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold">"{run.query}"</h4>
              <span className="text-xs text-muted-foreground">
                {formatRelative(run.createdAt)}
              </span>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {run.summary}
            </p>
            {run.sources?.length > 0 && (
              <div className="mt-3">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="text-[11px]">
                    {run.sources.length} kaynak
                  </Badge>
                </div>
                <ul className="mt-2 max-h-64 overflow-y-auto fichr-scroll space-y-1.5 pr-1">
                  {run.sources.map((src, j) => (
                    <li key={`${src.url}-${j}`}>
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block rounded-lg border border-transparent p-2.5 transition-colors hover:border-border hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="flex items-start justify-between gap-2">
                          <span className="line-clamp-1 text-sm font-medium text-primary">
                            {src.title}
                          </span>
                          <ExternalLink
                            className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {src.host}
                          {src.date ? ` • ${src.date}` : ''}
                        </span>
                        {src.snippet && (
                          <span className="mt-1 line-clamp-2 block text-xs text-muted-foreground/90">
                            {src.snippet}
                          </span>
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </motion.article>
        ))
      )}
    </div>
  )
}
