'use client'

import * as React from 'react'
import { useTheme } from 'next-themes'
import { useQueryClient } from '@tanstack/react-query'
import { Lightbulb, Moon, RefreshCw, Sun } from 'lucide-react'
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command'
import type { IdeaDTO, Stage } from '@/lib/types'

/** Stage dot colors (v1 stage language: amber/cyan/violet/emerald). */
const STAGE_DOT: Record<Stage, string> = {
  SPARK: 'bg-amber-500',
  RESEARCHED: 'bg-cyan-500',
  ANALYZED: 'bg-violet-500',
  READY: 'bg-emerald-500',
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd
      aria-hidden="true"
      className="inline-flex h-5 min-w-5 select-none items-center justify-center rounded border border-border bg-muted px-1 font-mono text-[10px] font-medium text-muted-foreground"
    >
      {children}
    </kbd>
  )
}

export function CommandPalette({
  open,
  onOpenChange,
  ideas,
  onSelectIdea,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  ideas: IdeaDTO[]
  onSelectIdea: (id: string) => void
}) {
  const { resolvedTheme, setTheme } = useTheme()
  const queryClient = useQueryClient()

  /** "Yeni Fikir": wait for the palette to close (Radix restores focus to the
   *  trigger on unmount), then scroll to + focus the capture form title input. */
  function focusCaptureTitle() {
    window.setTimeout(() => {
      const el = document.getElementById('capture-title')
      if (!el) return
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.focus({ preventScroll: true })
    }, 300)
  }

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Komut Paleti"
      description="Fikir ara veya bir eylem seç"
    >
      <CommandInput placeholder="Fikir ara veya bir eylem yaz…" />
      <CommandList>
        <CommandEmpty>Sonuç yok</CommandEmpty>

        <CommandGroup heading="Fikirler">
          {ideas.map((idea) => (
            <CommandItem
              key={idea.id}
              value={`${idea.title} ${idea.tags ?? ''}`}
              onSelect={() => {
                onOpenChange(false)
                onSelectIdea(idea.id)
              }}
            >
              <span
                className={`size-2 shrink-0 rounded-full ${STAGE_DOT[idea.stage]}`}
                aria-hidden="true"
              />
              <span className="truncate">{idea.title}</span>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Eylemler">
          <CommandItem
            onSelect={() => {
              onOpenChange(false)
              focusCaptureTitle()
            }}
          >
            <Lightbulb aria-hidden="true" />
            Yeni Fikir
          </CommandItem>
          <CommandItem
            onSelect={() =>
              setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
            }
          >
            <Sun className="hidden dark:block" aria-hidden="true" />
            <Moon className="dark:hidden" aria-hidden="true" />
            Tema Değiştir
          </CommandItem>
          <CommandItem
            onSelect={() => {
              queryClient.invalidateQueries({ queryKey: ['ideas'] })
              queryClient.invalidateQueries({ queryKey: ['stats'] })
              onOpenChange(false)
            }}
          >
            <RefreshCw aria-hidden="true" />
            Fikirleri Yenile
          </CommandItem>
        </CommandGroup>
      </CommandList>

      <div className="flex items-center justify-between gap-2 border-t border-border/70 px-3 py-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Kbd>↑↓</Kbd>
          gez
          <Kbd>↵</Kbd>
          seç
        </span>
        <span className="flex items-center gap-1.5">
          <Kbd>ESC</Kbd>
          kapat
        </span>
      </div>
    </CommandDialog>
  )
}
