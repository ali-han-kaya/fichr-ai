'use client'

import * as React from 'react'
import {
  CalendarDays,
  Download,
  Lightbulb,
  MoreVertical,
  Pencil,
  Printer,
  RefreshCcw,
  Tag,
  Trash2,
} from 'lucide-react'
import { useDeleteIdea, useExportIdea } from '@/hooks/use-ideas'
import { useToast } from '@/hooks/use-toast'
import {
  errorMessage,
  formatDate,
  parseTags,
  STAGE_META,
} from '@/components/fichr/utils'
import { StageBadge } from '@/components/fichr/stage-badge'
import { EditDialog } from '@/components/fichr/edit-dialog'
import { AnalysisPanel } from '@/components/fichr/analysis-panel'
import { ResearchPanel } from '@/components/fichr/research-panel'
import { PlanPanel } from '@/components/fichr/plan-panel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { IdeaDTO, Stage } from '@/lib/types'

const STAGE_HINTS: Record<Stage, string> = {
  SPARK: 'İpucu: "AI Analiz" sekmesinden başla; Fichr fikrini 100 üzerinden puanlasın.',
  RESEARCHED:
    'Web doğrulaması tamam — sıra analizde. "AI Analiz" sekmesini aç.',
  ANALYZED:
    'Analiz hazır! "Aksiyon Planı" sekmesinden kişisel planını oluştur.',
  READY:
    'Tebrikler, fikrin aksiyona hazır. Planı uygula ve bir sonraki kıvılcımı yakala.',
}

export function IdeaDetail({
  idea,
  onPrintRequest,
}: {
  idea: IdeaDTO | null
  onPrintRequest?: () => void
}) {
  const { toast } = useToast()
  const removeIdea = useDeleteIdea()
  const exportIdea = useExportIdea()
  const [tab, setTab] = React.useState('overview')
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [editOpen, setEditOpen] = React.useState(false)

  React.useEffect(() => {
    setTab('overview')
  }, [idea?.id])

  if (!idea) {
    return (
      <Card className="flex min-h-[320px] items-center justify-center border-dashed">
        <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Lightbulb className="size-6" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium">Bir fikir seç</p>
          <p className="max-w-xs text-xs text-muted-foreground">
            Soldaki listeden bir fikir seç; analiz, araştırma ve aksiyon planı
            burada açılır.
          </p>
        </CardContent>
      </Card>
    )
  }

  const tags = parseTags(idea.tags)

  async function handleDelete() {
    try {
      await removeIdea.mutateAsync(idea!.id)
      toast({ title: 'Fikir silindi' })
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Fikir silinemedi',
        description: errorMessage(err),
      })
    }
  }

  /** Fetch the markdown föy from the server and trigger a Blob download. */
  async function handleExport() {
    if (!idea || exportIdea.isPending) return
    try {
      const { markdown, filename } = await exportIdea.mutateAsync(idea.id)
      const blob = new Blob([markdown], {
        type: 'text/markdown;charset=utf-8',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename || `${idea.title}.md`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast({ title: 'Föy indirildi' })
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Föy indirilemedi',
        description: errorMessage(err),
      })
    }
  }

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold leading-snug sm:text-xl">
                {idea.title}
              </h2>
              <StageBadge stage={idea.stage} />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="size-3.5" aria-hidden="true" />
                Oluşturuldu: {formatDate(idea.createdAt)}
              </span>
              <span className="inline-flex items-center gap-1">
                <RefreshCcw className="size-3.5" aria-hidden="true" />
                Güncellendi: {formatDate(idea.updatedAt)}
              </span>
            </p>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-10 w-10 shrink-0"
                aria-label="Fikir menüsü"
              >
                <MoreVertical className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() => setEditOpen(true)}
              >
                <Pencil className="size-4" aria-hidden="true" />
                Fikri Düzenle
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={exportIdea.isPending}
                onSelect={() => handleExport()}
              >
                <Download className="size-4" aria-hidden="true" />
                Föy İndir (.md)
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => onPrintRequest?.()}
              >
                <Printer className="size-4" aria-hidden="true" />
                PDF olarak Kaydet
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onSelect={(e) => {
                  e.preventDefault()
                  setConfirmOpen(true)
                }}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Fikri Sil
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>

      <CardContent>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
          {idea.description}
        </p>

        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Tag className="size-3.5 text-muted-foreground" aria-hidden="true" />
            {tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="text-[11px] font-normal">
                #{tag}
              </Badge>
            ))}
          </div>
        )}

        <Tabs value={tab} onValueChange={setTab} className="mt-5">
          <TabsList className="grid h-auto w-full grid-cols-2 sm:grid-cols-4">
            <TabsTrigger value="overview" className="min-h-[44px] py-2 text-xs sm:text-sm">
              Genel Bakış
            </TabsTrigger>
            <TabsTrigger value="analysis" className="min-h-[44px] py-2 text-xs sm:text-sm">
              AI Analiz
            </TabsTrigger>
            <TabsTrigger value="research" className="min-h-[44px] py-2 text-xs sm:text-sm">
              Araştırma
            </TabsTrigger>
            <TabsTrigger value="plan" className="min-h-[44px] py-2 text-xs sm:text-sm">
              Aksiyon Planı
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Kategori</p>
                <p className="mt-0.5 truncate text-sm font-semibold">
                  {idea.category || '—'}
                </p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Skor</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {idea.analysis ? `${Math.round(idea.analysis.score)}/100` : '—'}
                </p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Araştırma</p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {idea.research?.length ?? 0} tarama
                </p>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-xs text-muted-foreground">Aşama</p>
                <p className="mt-0.5 text-sm font-semibold">
                  {STAGE_META[idea.stage].label}
                </p>
              </div>
            </div>
            <div className="rounded-xl border-l-4 border-primary bg-primary/5 p-4 text-sm text-muted-foreground">
              {STAGE_HINTS[idea.stage]}
            </div>
          </TabsContent>

          <TabsContent value="analysis" className="mt-4">
            <AnalysisPanel idea={idea} />
          </TabsContent>

          <TabsContent value="research" className="mt-4">
            <ResearchPanel key={idea.id} idea={idea} />
          </TabsContent>

          <TabsContent value="plan" className="mt-4">
            <PlanPanel
              key={idea.id}
              idea={idea}
              onGoToAnalysis={() => setTab('analysis')}
            />
          </TabsContent>
        </Tabs>
      </CardContent>

      <EditDialog idea={idea} open={editOpen} onOpenChange={setEditOpen} />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Bu fikri silmek istediğine emin misin?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Bu işlem geri alınamaz. "{idea.title}" fikri, analizi,
              araştırmaları ve aksiyon planıyla birlikte kalıcı olarak silinir.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={removeIdea.isPending}>
              Vazgeç
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleDelete()
              }}
              disabled={removeIdea.isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {removeIdea.isPending ? 'Siliniyor…' : 'Evet, Sil'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
