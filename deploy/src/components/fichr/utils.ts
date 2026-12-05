import { format, formatDistanceToNow } from 'date-fns'
import { tr } from 'date-fns/locale'
import type { Stage } from '@/lib/types'

export const CATEGORIES = [
  'Genel',
  'Teknoloji',
  'Sağlık',
  'Eğitim',
  'Finans',
  'E-ticaret',
  'Sürdürülebilirlik',
  'Diğer',
] as const

export const STAGE_META: Record<
  Stage,
  { label: string; className: string }
> = {
  SPARK: {
    label: 'Kıvılcım',
    className:
      'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  },
  RESEARCHED: {
    label: 'Araştırıldı',
    className:
      'bg-cyan-500/15 text-cyan-700 dark:text-cyan-400 border-cyan-500/30',
  },
  ANALYZED: {
    label: 'Analiz Edildi',
    className:
      'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
  },
  READY: {
    label: 'Aksiyona Hazır',
    className:
      'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
  },
}

/** Parse newline-separated bullet strings ("• x", "- x", "1) x") into clean items. */
export function bulletLines(text: string): string[] {
  if (!text?.trim()) return []
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-•*·]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)
  return lines.length > 0 ? lines : [text.trim()]
}

export function parseTags(tags: string | undefined | null): string[] {
  if (!tags?.trim()) return []
  return tags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
}

export function formatRelative(iso: string): string {
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true, locale: tr })
  } catch {
    return ''
  }
}

export function formatDate(iso: string): string {
  try {
    return format(new Date(iso), 'd MMM yyyy, HH:mm', { locale: tr })
  } catch {
    return ''
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message
  return 'Beklenmeyen bir hata oluştu'
}
