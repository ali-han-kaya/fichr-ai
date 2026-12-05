'use client'

import * as React from 'react'
import { Loader2, Sparkles } from 'lucide-react'
import { useCreateIdea } from '@/hooks/use-ideas'
import { useToast } from '@/hooks/use-toast'
import { errorMessage } from '@/components/fichr/utils'
import { CATEGORIES } from '@/components/fichr/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function CaptureForm({ onCreated }: { onCreated?: (id: string) => void }) {
  const { toast } = useToast()
  const create = useCreateIdea()

  const [title, setTitle] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [category, setCategory] = React.useState<string>(CATEGORIES[0])
  const [tags, setTags] = React.useState('')
  const [errors, setErrors] = React.useState<{ title?: string; description?: string }>({})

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
    if (!validate() || create.isPending) return

    try {
      const res = await create.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        category,
        tags: tags.trim() || undefined,
      })
      toast({
        title: 'Fikrin kaydedildi',
        description: 'Kıvılcımın listeye eklendi — şimdi analiz sırası.',
      })
      setTitle('')
      setDescription('')
      setTags('')
      setCategory(CATEGORIES[0])
      setErrors({})
      onCreated?.(res.idea.id)
    } catch (err) {
      toast({
        variant: 'destructive',
        title: 'Fikir kaydedilemedi',
        description: errorMessage(err),
      })
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border/70 bg-card/90 p-4 shadow-sm backdrop-blur sm:p-6"
      noValidate
    >
      <h2 className="text-base font-semibold sm:text-lg">Yeni Fikir Yakala</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Bir kıvılcım yaz; gerisini Fichr düşünür.
      </p>

      <div className="mt-4 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="capture-title">Başlık</Label>
          <Input
            id="capture-title"
            placeholder="Fikrinin başlığı…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={!!errors.title}
            className="h-11"
          />
          {errors.title && (
            <p className="text-xs font-medium text-destructive">{errors.title}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="idea-description">Açıklama</Label>
          <Textarea
            id="idea-description"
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
            <Label htmlFor="idea-category">Kategori</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="idea-category" className="h-11 w-full">
                <SelectValue placeholder="Kategori seç" />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="idea-tags">Etiketler</Label>
            <Input
              id="idea-tags"
              placeholder="yapayzeka, mobil"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="h-11"
            />
          </div>
        </div>

        <Button
          type="submit"
          className="h-11 w-full text-sm font-semibold sm:w-auto sm:px-6"
          disabled={create.isPending}
        >
          {create.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="size-4" aria-hidden="true" />
          )}
          {create.isPending ? 'Kaydediliyor…' : 'Kıvılcımı Yak'}
        </Button>
      </div>
    </form>
  )
}
