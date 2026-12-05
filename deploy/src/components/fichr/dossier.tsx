'use client'

import * as React from 'react'
import Image from 'next/image'
import ReactMarkdown from 'react-markdown'
import {
  formatDate,
  formatRelative,
  parseTags,
  STAGE_META,
} from '@/components/fichr/utils'
import type { IdeaDTO } from '@/lib/types'

/** Plain, ink-friendly markdown styles for print (always black on white). */
const printMarkdownComponents = {
  h1: (p: React.ComponentProps<'h1'>) => (
    <h1 className="mt-5 mb-2 text-xl font-bold first:mt-0" {...p} />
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
    <p className="my-2 text-sm leading-relaxed" {...p} />
  ),
  ul: (p: React.ComponentProps<'ul'>) => (
    <ul className="my-2 list-disc space-y-1 pl-5 text-sm" {...p} />
  ),
  ol: (p: React.ComponentProps<'ol'>) => (
    <ol className="my-2 list-decimal space-y-1 pl-5 text-sm" {...p} />
  ),
  li: (p: React.ComponentProps<'li'>) => <li className="leading-relaxed" {...p} />,
  strong: (p: React.ComponentProps<'strong'>) => (
    <strong className="font-semibold" {...p} />
  ),
  em: (p: React.ComponentProps<'em'>) => <em className="italic" {...p} />,
  a: (p: React.ComponentProps<'a'>) => (
    <a className="break-all underline underline-offset-2" {...p} />
  ),
  blockquote: (p: React.ComponentProps<'blockquote'>) => (
    <blockquote className="my-2 border-l-4 border-black/30 pl-3 text-sm italic" {...p} />
  ),
  code: (p: React.ComponentProps<'code'>) => (
    <code className="rounded bg-black/5 px-1 py-0.5 font-mono text-xs" {...p} />
  ),
  hr: () => <hr className="my-4 border-black/20" />,
  table: (p: React.ComponentProps<'table'>) => (
    <table className="my-2 w-full text-left text-sm" {...p} />
  ),
  th: (p: React.ComponentProps<'th'>) => (
    <th className="border-b border-black/30 px-2 py-1 font-semibold" {...p} />
  ),
  td: (p: React.ComponentProps<'td'>) => (
    <td className="border-b border-black/15 px-2 py-1" {...p} />
  ),
}

/**
 * Print-only "föy" (dossier). Mounted by page.tsx in print mode; hidden on
 * screen, displayed only via @media print (see globals.css #fichr-dossier).
 * Triggers window.print() after mount and resets state via onAfterPrint.
 */
export function Dossier({
  idea,
  onAfterPrint,
}: {
  idea: IdeaDTO
  onAfterPrint: () => void
}) {
  const analysis = idea.analysis
  const runs = idea.research ?? []
  const plan = idea.plan
  const tags = parseTags(idea.tags)

  React.useEffect(() => {
    const timer = window.setTimeout(() => window.print(), 50)
    const handleAfterPrint = () => onAfterPrint()
    window.addEventListener('afterprint', handleAfterPrint)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('afterprint', handleAfterPrint)
    }
  }, [onAfterPrint])

  return (
    <section
      id="fichr-dossier"
      className="hidden max-w-[800px] mx-auto px-8 py-6 text-black print:block"
    >
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-black/20 pb-4">
        <Image
          src="/fichr-logo.png"
          alt="Fichr AI logosu"
          width={44}
          height={44}
          className="rounded-lg"
        />
        <div>
          <p className="text-lg font-bold leading-tight">Fichr AI</p>
          <p className="text-xs text-black/60">Fikirden Aksiyona</p>
        </div>
        <p className="ml-auto text-right text-xs text-black/60">
          Föy tarihi
          <br />
          {formatDate(new Date().toISOString())}
        </p>
      </header>

      {/* Title + meta */}
      <div className="mt-5 break-inside-avoid">
        <h1 className="text-2xl font-extrabold leading-snug">{idea.title}</h1>
        <p className="mt-2 text-xs text-black/70">
          Kategori: {idea.category || '—'} · Aşama: {STAGE_META[idea.stage].label}{' '}
          · Oluşturuldu: {formatDate(idea.createdAt)} · Güncellendi:{' '}
          {formatDate(idea.updatedAt)}
        </p>
        {tags.length > 0 && (
          <p className="mt-1 text-xs text-black/70">
            Etiketler: {tags.map((t) => `#${t}`).join(' ')}
          </p>
        )}
      </div>

      {/* Description */}
      <div className="mt-5 break-inside-avoid">
        <h2 className="text-base font-bold border-b border-black/15 pb-1">
          Fikir Açıklaması
        </h2>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">
          {idea.description}
        </p>
      </div>

      {/* Analysis scores */}
      {analysis && (
        <div className="mt-5 break-inside-avoid">
          <h2 className="text-base font-bold border-b border-black/15 pb-1">
            AI Analizi
          </h2>
          <table className="mt-2 w-full max-w-sm text-left text-sm">
            <tbody>
              <tr>
                <th className="border-b border-black/15 py-1 pr-4 font-medium">
                  Genel Skor
                </th>
                <td className="border-b border-black/15 py-1 font-semibold tabular-nums">
                  {Math.round(analysis.score)}/100
                </td>
              </tr>
              <tr>
                <th className="border-b border-black/15 py-1 pr-4 font-medium">
                  Yenilik
                </th>
                <td className="border-b border-black/15 py-1 tabular-nums">
                  {analysis.novelty}
                </td>
              </tr>
              <tr>
                <th className="border-b border-black/15 py-1 pr-4 font-medium">
                  Uygulanabilirlik
                </th>
                <td className="border-b border-black/15 py-1 tabular-nums">
                  {analysis.feasibility}
                </td>
              </tr>
              <tr>
                <th className="border-b border-black/15 py-1 pr-4 font-medium">
                  Pazar Potansiyeli
                </th>
                <td className="border-b border-black/15 py-1 tabular-nums">
                  {analysis.market}
                </td>
              </tr>
              <tr>
                <th className="border-b border-black/15 py-1 pr-4 font-medium">
                  Risk
                </th>
                <td className="border-b border-black/15 py-1 tabular-nums">
                  {analysis.risk}
                </td>
              </tr>
            </tbody>
          </table>
          <p className="mt-3 text-sm leading-relaxed">
            <span className="font-semibold">Değerlendirme: </span>
            {analysis.verdict}
          </p>
        </div>
      )}

      {/* Research runs + sources (plain URLs, printable) */}
      {runs.length > 0 && (
        <div className="mt-5">
          <h2 className="text-base font-bold border-b border-black/15 pb-1">
            Araştırma ({runs.length} tarama)
          </h2>
          {runs.map((run, i) => (
            <div key={run.id ?? `${run.createdAt}-${i}`} className="mt-3 break-inside-avoid">
              <h3 className="text-sm font-semibold">
                {i + 1}. "{run.query}"
              </h3>
              <p className="text-xs text-black/60">{formatRelative(run.createdAt)}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">
                {run.summary}
              </p>
              {run.sources?.length > 0 && (
                <div className="mt-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide">
                    Kaynaklar
                  </h4>
                  <ol className="mt-1 list-decimal space-y-1 pl-5 text-xs">
                    {run.sources.map((src, j) => (
                      <li key={`${src.url}-${j}`} className="break-inside-avoid">
                        <span className="font-medium">{src.title}</span>
                        {src.host ? ` — ${src.host}` : ''}
                        <span className="block break-all text-black/70">
                          {src.url}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Action plan */}
      {plan && (
        <div className="mt-5">
          <h2 className="text-base font-bold border-b border-black/15 pb-1">
            Aksiyon Planı
          </h2>
          <div className="mt-1">
            <ReactMarkdown components={printMarkdownComponents}>
              {plan.content}
            </ReactMarkdown>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-8 border-t border-black/20 pt-2 text-xs text-black/60">
        Fichr AI ile hazırlandı — fikirden aksiyona. Yapay zeka çıktıları
        tavsiye yerine geçmez.
      </footer>
    </section>
  )
}
