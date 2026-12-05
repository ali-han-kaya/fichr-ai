export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/70 bg-background/60">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-1 px-4 py-4 text-center text-sm text-muted-foreground sm:flex-row sm:text-left sm:px-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <p className="font-medium">
          Fichr AI — <span className="text-primary">Fikirden Aksiyona</span>
        </p>
        <p className="text-xs">
          Yapay zeka çıktıları tavsiye yerine geçmez
        </p>
      </div>
    </footer>
  )
}
