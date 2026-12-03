import { memo } from 'react'
import { Badge } from '@/components/ui/badge'
import { STAGE_META } from '@/components/fichr/utils'
import type { Stage } from '@/lib/types'
import { cn } from '@/lib/utils'

export const StageBadge = memo(function StageBadge({
  stage,
  className,
}: {
  stage: Stage
  className?: string
}) {
  const meta = STAGE_META[stage]
  return (
    <Badge variant="outline" className={cn(meta.className, className)}>
      {meta.label}
    </Badge>
  )
})
