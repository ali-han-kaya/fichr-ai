'use client'

import * as React from 'react'
import { MotionConfig } from 'framer-motion'
import { useIdeas } from '@/hooks/use-ideas'
import { SiteHeader } from '@/components/fichr/site-header'
import { SiteFooter } from '@/components/fichr/site-footer'
import { Hero } from '@/components/fichr/hero'
import { StatsRow } from '@/components/fichr/stats-cards'
import { IdeaList } from '@/components/fichr/idea-list'
import { IdeaDetail } from '@/components/fichr/idea-detail'
import { CommandPalette } from '@/components/fichr/command-palette'
import { Dossier } from '@/components/fichr/dossier'

export default function HomePage() {
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [paletteOpen, setPaletteOpen] = React.useState(false)
  const [printMode, setPrintMode] = React.useState(false)
  const { data: ideas } = useIdeas()

  // Keep selection valid (e.g. after a delete elsewhere).
  React.useEffect(() => {
    if (selectedId && ideas && !ideas.some((idea) => idea.id === selectedId)) {
      setSelectedId(null)
    }
  }, [ideas, selectedId])

  // Ctrl/Cmd+K toggles the command palette (ignored while typing in
  // inputs/textareas; cmdk handles keys inside its own input).
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        const target = e.target as HTMLElement | null
        const tag = target?.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) {
          return
        }
        e.preventDefault()
        setPaletteOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const selected = ideas?.find((idea) => idea.id === selectedId) ?? null

  const handleSelectFromPalette = React.useCallback((id: string) => {
    setSelectedId(id)
    // Let the dialog close, then bring the workspace into view.
    window.setTimeout(() => {
      document
        .getElementById('calisma-alani')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 80)
  }, [])

  const handleAfterPrint = React.useCallback(() => setPrintMode(false), [])

  return (
    <MotionConfig reducedMotion="user">
      <a
        href="#ana-icerik"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        İçeriğe atla
      </a>

      <div className="fichr-app flex min-h-screen flex-col">
        <SiteHeader onOpenPalette={() => setPaletteOpen(true)} />
        <main
          id="ana-icerik"
          tabIndex={-1}
          className="flex-1 focus:outline-none"
        >
          <Hero onCreated={setSelectedId} />
          <StatsRow />
          <section
            id="calisma-alani"
            aria-label="Fichr çalışma alanı"
            className="mx-auto grid w-full max-w-6xl scroll-mt-20 grid-cols-1 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12"
          >
            <div className="lg:col-span-5">
              <IdeaList selectedId={selectedId} onSelect={setSelectedId} />
            </div>
            <div className="lg:col-span-7">
              <IdeaDetail
                idea={selected}
                onPrintRequest={() => setPrintMode(true)}
              />
            </div>
          </section>
        </main>
        <SiteFooter />
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        ideas={ideas ?? []}
        onSelectIdea={handleSelectFromPalette}
      />

      {/* Print/PDF mode: mount the dossier, it triggers window.print() itself. */}
      {printMode && selected && (
        <Dossier idea={selected} onAfterPrint={handleAfterPrint} />
      )}
    </MotionConfig>
  )
}
