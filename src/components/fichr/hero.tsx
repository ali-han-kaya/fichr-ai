'use client'

import Image from 'next/image'
import { CaptureForm } from '@/components/fichr/capture-form'

export function Hero({ onCreated }: { onCreated?: (id: string) => void }) {
  return (
    <section className="relative overflow-hidden border-b border-border/70">
      {/* Decorative hero visual (generated in parallel); low opacity so text stays readable */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <Image
          src="/fichr-hero.png"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-15 dark:opacity-10"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/70 to-background" />
        <div className="absolute -top-24 right-[-10%] size-72 rounded-full bg-primary/20 blur-3xl dark:bg-primary/25" />
      </div>

      <div className="relative mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
            Fikrin kıvılcımını{' '}
            <span className="text-primary">aksiyona</span> dönüştür
          </h1>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">
            Fichr AI fikrini analiz eder, web'de doğrular ve sana adım adım bir
            aksiyon planı hazırlar.
          </p>
        </div>
        <div className="mx-auto mt-6 max-w-2xl">
          <CaptureForm onCreated={onCreated} />
        </div>
      </div>
    </section>
  )
}
