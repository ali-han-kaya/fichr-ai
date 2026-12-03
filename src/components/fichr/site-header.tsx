'use client'

import Image from 'next/image'
import { Search } from 'lucide-react'
import { ThemeToggle } from '@/components/fichr/theme-toggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

export function SiteHeader({
  onOpenPalette,
}: {
  onOpenPalette?: () => void
}) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/70 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Image
            src="/fichr-logo.png"
            alt="Fichr AI logosu"
            width={32}
            height={32}
            className="size-8 rounded-lg ring-1 ring-border"
          />
          <span className="truncate text-lg font-bold tracking-tight">
            Fichr AI
          </span>
          <Badge
            variant="outline"
            className="hidden border-primary/30 bg-primary/10 text-xs font-medium text-primary sm:inline-flex"
          >
            Fikirden Aksiyona
          </Badge>
        </div>
        <nav aria-label="Üst menü" className="flex items-center gap-2">
          <Button
            variant="outline"
            className="h-10 gap-2 rounded-full border-border/70 bg-background/60 px-3 font-normal text-muted-foreground"
            aria-label="Komut paletini aç"
            title="Komut paletini aç (Ctrl/Cmd+K)"
            onClick={onOpenPalette}
          >
            <Search className="size-4" aria-hidden="true" />
            <span className="hidden text-sm sm:inline">Ara...</span>
            <kbd
              aria-hidden="true"
              className="hidden select-none items-center rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium sm:inline-flex"
            >
              ⌘K
            </kbd>
          </Button>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
