'use client'

import * as React from 'react'
import { Loader2, Save } from 'lucide-react'
import { usePatchIdea } from '@/hooks/use-ideas'
import { useToast } from '@/hooks/use-toast'
import { CATEGORIES, errorMessage } from '@/components/fichr/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { IdeaDTO } from '@/lib/types'

/** Edit an idea with the same validation as the capture form; saves a partial
 *  diff via PATCH /api/ideas/[id]. */
export function EditDialog({
  idea,
  open,
  onOpenChange,
}: {
  idea: IdeaDTO
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { toast } = useToast()
  const patchIdea = usePatchIdea()

  const [title, setTitle] = React.useState(idea.title)
  const [description, setDescription] = React.useState(idea.description)
  const [category, setCategory] = React.useState(idea.category || CATEGORIES[0])
  const [tags, setTags] = React.useState(idea.tags ?? '')
  const [errors, setErrors] = React.useState<{
    title?: string
    description?: string
  }>({})

  // Re-sync fields whenever the dialog is (re)opened or the idea changes.
  React.useEffect(() => {
    if (open) {
      setTitle(idea.title)
      setDescription(idea.description)
      setCategory(idea.category || CATEGORIES[0])
      setTags(idea.tags ?? '')
      setErrors({})
    }
  }, [open, idea])

  // If the idea has a custom category, keep it selectable on top of presets.
  const categoryOptions = React.useMemo(() => {
    const base = CATEGORIES as readonly string[]
    return category && !base.includes(category) ? [category, ...base] : base
  }, [category])

  function validate(): boolean {
    const next: { title?: string; description?: string } = {}
    if (title.trim().length < 3) {
      next.title = 'Başlık en az 3 karakter olmalı'
    }
    if (description.trim().length < 10) {
      next.description = 'Açıklama en az 10 karakter olmalı'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate() || patchIdea.isPending) return

    // Partial diff only — PATCH merges partial updates.
    const patch: Partial<
      Pick<IdeaDTO, 'title' | 'description' | 'category' | 'tags'>
    > = {}
    if (title.trim() !== idea.title) patch.title = title.trim()
    if (description.trim() !== idea.description)
      patch.description = description.trim()
    if (category !== idea.category) patch.category = category
    if (tags.trim() !== (idea.tags ?? '')) patch.tags = tags.trim()

    if (Object.keys(patch).length === 0) {
      onOpenChange(false)
      return
    }

    try {
      await patchIdea.mutateAsync({ id: idea.id, ...patch })
      toast({ title: 'Fikir güncellendi' })
      onOpenChange(false)
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Fikir güncellenemedi',
        description: errorMessage(err),
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Fikri Düzenle</DialogTitle>
          <DialogDescription>
            Fikrin bilgilerini güncelle; analiz ve araştırmalar korunur.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="edit-title">Başlık</Label>
            <Input
              id="edit-title"
              placeholder="Fikrinin başlığı…"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={!!errors.title}
              className="h-11"
            />
            {errors.title && (
              <p className="text-xs font-medium text-destructive">
                {errors.title}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-description">Açıklama</Label>
            <Textarea
              id="edit-description"
              placeholder="Fikrini birkaç cümleyle anlat…"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-invalid={!!errors.description}
            />
            {errors.description && (
              <p className="text-xs font-medium text-destructive">
                {errors.description}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit-category">Kategori</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="edit-category" className="h-11 w-full">
                  <SelectValue placeholder="Kategori seç" />
                </SelectTrigger>
                <SelectContent>
                  {categoryOptions.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-tags">Etiketler</Label>
              <Input
                id="edit-tags"
                placeholder="yapayzeka, mobil"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                className="h-11"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => onOpenChange(false)}
              disabled={patchIdea.isPending}
            >
              Vazgeç
            </Button>
            <Button
              type="submit"
              className="h-11"
              disabled={patchIdea.isPending}
            >
              {patchIdea.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              {patchIdea.isPending ? 'Kaydediliyor…' : 'Kaydet'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
