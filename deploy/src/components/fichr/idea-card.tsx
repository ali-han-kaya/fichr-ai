'use client'

import { memo } from 'react'
import { motion } from 'framer-motion'
import { formatRelative, parseTags } from '@/components/fichr/utils'
import { StageBadge } from '@/components/fichr/stage-badge'
import { Badge } from '@/components/ui/badge'
import type { IdeaDTO } from '@/lib/types'
import { cn } from '@/lib/utils'

interface IdeaCardProps {
  idea: IdeaDTO
  active: boolean
  index: number
  onSelect: (id: string) => void
}

export const IdeaCard = memo(function IdeaCard({
  idea,
  active,
  index,
  onSelect,
}: IdeaCardProps) {
  const tags = parseTags(idea.tags)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: Math.min(index, 8) * 0.04 }}
    >
      <button
        type="button"
        onClick={() => onSelect(idea.id)}
        aria-current={active ? 'true' : undefined}
        className={cn(
          'w-full min-h-[44px] rounded-xl border bg-card p-4 text-left shadow-sm transition-colors',
          'hover:border-primary/40 hover:bg-accent/40',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          active && 'border-primary/60 bg-primary/5 ring-2 ring-primary/60'
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 font-semibold leading-snug">
            {idea.title}
          </h3>
          <StageBadge stage={idea.stage} className="shrink-0" />
        </div>

        <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">
          {idea.description}
        </p>

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {idea.category && (
            <Badge
              variant="secondary"
              className="text-[11px] font-normal"
            >
              {idea.category}
            </Badge>
          )}
          {idea.analysis && (
            <Badge className="border-transparent bg-primary/90 text-[11px] font-semibold text-primary-foreground">
              {Math.round(idea.analysis.score)}/100
            </Badge>
          )}
          <span className="text-[11px] text-muted-foreground">
            {formatRelative(idea.createdAt)}
          </span>
        </div>

        {tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1" aria-label="Etiketler">
            {tags.slice(0, 4).map((tag) => (
              <span
                key={tag}
                className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </button>
    </motion.div>
  )
})
