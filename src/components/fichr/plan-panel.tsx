'use client'

import * as React from 'react'
import ReactMarkdown from 'react-markdown'
import { motion } from 'framer-motion'
import { Bot, Copy, Loader2, Rocket, TriangleAlert } from 'lucide-react'
import { usePlanIdea } from '@/hooks/use-ideas'
import { useToast } from '@/hooks/use-toast'
import { errorMessage, formatRelative } from '@/components/fichr/utils'
import { Button } from '@/components/ui/button'
import type { IdeaDTO } from '@/lib/types'

const markdownComponents = {
  h1: (p: React.ComponentProps<'h1'>) => (
    <h1 className="mt-4 mb-2 text-xl font-bold first:mt-0" {...p} />
  ),
  h2: (p: React.ComponentProps<'h2'>) => (
    <h2 className="mt-5 mb-2 text-lg font-bold first:mt-0" {...p} />
  ),
  h3: (p: React.ComponentProps<'h3'>) => (
    <h3 className="mt-4 mb-1.5 text-base font-semibold first:mt-0" {...p} />
  ),
  h4: (p: React.ComponentProps<'h4'>) => (
    <h4 className="mt-3 mb-1 text-sm font-semibold first:mt-0" {...p} />
  ),
  p: (p: React.ComponentProps<'p'>) => (
    <p className="my-2 text-sm leading-relaxed text-muted-foreground" {...p} />
  ),
  ul: (p: React.ComponentProps<'ul'>) => (
    <ul className="my-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground" {...p} />
  ),
  ol: (p: React.ComponentProps<'ol'>) => (
    <ol className="my-2 list-decimal space-y-1 pl-5 text-sm text-muted-foreground" {...p} />
  ),
  li: (p: React.ComponentProps<'li'>) => <li className="leading-relaxed" {...p} />,
  strong: (p: React.ComponentProps<'strong'>) => (
    <strong className="font-semibold text-foreground" {...p} />
  ),
  em: (p: React.ComponentProps<'em'>) => <em className="italic" {...p} />,
  a: (p: React.ComponentProps<'a'>) => (
    <a className="text-primary underline underline-offset-2" target="_blank" rel="noreferrer" {...p} />
  ),
  blockquote: (p: React.ComponentProps<'blockquote'>) => (
    <blockquote className="my-2 border-l-4 border-primary/50 pl-3 text-sm italic text-muted-foreground" {...p} />
  ),
  code: (p: React.ComponentProps<'code'>) => (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs" {...p} />
  ),
  hr: () => <hr className="my-4 border-border" />,
  table: (p: React.ComponentProps<'table'>) => (
    <table className="my-2 w-full text-left text-sm" {...p} />
  ),
  th: (p: React.ComponentProps<'th'>) => (
    <th className="border-b border-border px-2 py-1 font-semibold" {...p} />
  ),
  td: (p: React.ComponentProps<'td'>) => (
    <td className="border-b border-border/50 px-2 py-1 text-muted-foreground" {...p} />
  ),
}

export function PlanPanel({
  idea,
  onGoToAnalysis,
}: {
  idea: IdeaDTO
  onGoToAnalysis: () => void
}) {
  const { toast } = useToast()
  const plan = usePlanIdea()

  async function copyPlan() {
    if (!idea.plan) return
    const text = idea.plan.content
    try {
      await navigator.clipboard.writeText(text)
      toast({ title: 'Plan kopyalandı' })
    } catch {
      // Clipboard API rejected — fall back to the hidden-textarea select method.
      try {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        document.execCommand('copy')
        document.body.removeChild(ta)
        toast({ title: 'Plan kopyalandı' })
      } catch {
        toast({
          variant: 'destructive',
          title: 'Plan kopyalanamadı',
          description: 'Tarayıcı kopyalama iznini vermedi.',
        })
      }
    }
  }

  async function createPlan() {
    try {
      await plan.mutateAsync({ id: idea.id })
      toast({ title: 'Plan hazır', description: 'Aksiyon planın bu sekmede.' })
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Plan oluşturulamadı',
        description: errorMessage(err),
      })
    }
  }

  if (!idea.analysis) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 py-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400">
          <TriangleAlert className="size-6" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium">
          Aksiyon planı için önce AI Analiz gerekli
        </p>
        <p className="max-w-sm text-xs text-muted-foreground">
          Fichr, planı fikrinin güçlü ve zayıf yönlerine göre kişiselleştirir.
        </p>
        <Button variant="outline" className="mt-1 h-11" onClick={onGoToAnalysis}>
          <Bot className="size-4" aria-hidden="true" />
          Analize Geç
        </Button>
      </div>
    )
  }

  if (!idea.plan) {
    return plan.isPending ? (
      <div className="space-y-3" aria-busy="true" aria-live="polite">
        <div className="flex items-center gap-2">
          <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
          <p className="text-sm font-medium">Plan hazırlanıyor…</p>
        </div>
        <div className="space-y-2">
          <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
          <div className="h-3 w-full animate-pulse rounded bg-muted" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
          <div className="h-3 w-4/6 animate-pulse rounded bg-muted" />
        </div>
      </div>
    ) : (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <Rocket className="size-6" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium">Bu fikir için henüz plan yok</p>
        <p className="max-w-sm text-xs text-muted-foreground">
          Fichr; MVP, hedef kitle, 30/60/90 gün yol haritası, kaynaklar ve
          riskleri içeren bir aksiyon planı hazırlar.
        </p>
        <Button
          onClick={createPlan}
          className="mt-1 h-11"
          disabled={plan.isPending}
        >
          <Rocket className="size-4" aria-hidden="true" />
          Aksiyon Planı Oluştur
        </Button>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
          <Rocket className="size-3.5" aria-hidden="true" />
          Aksiyon planı hazır
        </span>
        <span className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {formatRelative(idea.plan.createdAt)}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10"
            aria-label="Planı kopyala"
            title="Planı kopyala"
            onClick={copyPlan}
          >
            <Copy className="size-4" aria-hidden="true" />
          </Button>
        </span>
      </div>
      <div className="mt-2 rounded-xl border border-border/70 bg-card p-4 sm:p-5">
        <ReactMarkdown components={markdownComponents}>
          {idea.plan.content}
        </ReactMarkdown>
      </div>
    </motion.div>
  )
}
