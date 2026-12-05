import { readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

export interface ChatMessageDTO {
  role: 'user' | 'assistant'
  content: string
}

interface ChatCompletionResult {
  choices?: Array<{
    message?: {
      content?: string | null
    }
  }>
}

interface ZaiConfig {
  baseUrl: string
  apiKey: string
  chatId?: string
  userId?: string
  token?: string
}

export interface WebSearchResult {
  name: string
  url: string
  snippet: string
  host_name: string
  date: string
}

// Vercel fonksiyon bütçesi 120 sn. Üç deneme x 90 sn bu bütçeyi aşar.
// En kötü durum: 2 x 38 sn + 0.75 sn ara = 76.75 sn; araştırmada 30 sn
// web aramasıyla birlikte ~112 sn; DB ve yanıt için ~8 sn kalır.
export const AI_MAX_ATTEMPTS = 2
export const AI_ATTEMPT_TIMEOUT_MS = 38_000
export const AI_TOTAL_BUDGET_MS = 82_000
export const AI_RETRY_DELAY_MS = 750
export const WEB_SEARCH_TIMEOUT_MS = 30_000

export class LLMRequestError extends Error {
  readonly retryable: boolean
  readonly status?: number
  readonly retryAfterMs?: number

  constructor(
    message: string,
    options: { retryable?: boolean; status?: number; retryAfterMs?: number } = {},
  ) {
    super(message)
    this.name = 'LLMRequestError'
    this.retryable = options.retryable ?? false
    this.status = options.status
    this.retryAfterMs = options.retryAfterMs
  }
}

function parseRetryAfter(response: Response): number | undefined {
  const value = response.headers.get('retry-after')
  if (!value) return undefined
  const seconds = Number(value)
  if (Number.isFinite(seconds) && seconds >= 0) return Math.round(seconds * 1000)
  const date = Date.parse(value)
  if (!Number.isNaN(date)) return Math.max(0, date - Date.now())
  return undefined
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status >= 500
}

function isRetryableError(error: unknown): boolean {
  if (error instanceof LLMRequestError) return error.retryable
  if (error instanceof DOMException && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
    return true
  }
  return error instanceof TypeError || error instanceof SyntaxError
}

function combineSignals(...signals: Array<AbortSignal | undefined>): AbortSignal {
  const present = signals.filter((signal): signal is AbortSignal => signal !== undefined)
  if (present.length === 1) return present[0]

  const controller = new AbortController()
  const abort = () => controller.abort()
  for (const signal of present) {
    if (signal.aborted) {
      controller.abort()
      break
    }
    signal.addEventListener('abort', abort, { once: true })
  }
  if (present.some((signal) => signal.aborted)) controller.abort()
  return controller.signal
}

async function loadZaiConfig(): Promise<ZaiConfig> {
  const configPaths = [
    path.join(process.cwd(), '.z-ai-config'),
    path.join(os.homedir(), '.z-ai-config'),
    '/etc/.z-ai-config',
  ]

  for (const filePath of configPaths) {
    try {
      const raw = await readFile(filePath, 'utf8')
      const parsed = JSON.parse(raw) as Partial<ZaiConfig>
      if (
        typeof parsed.baseUrl === 'string' &&
        parsed.baseUrl.trim() &&
        typeof parsed.apiKey === 'string' &&
        parsed.apiKey.trim()
      ) {
        return {
          baseUrl: parsed.baseUrl.trim().replace(/\/+$/, ''),
          apiKey: parsed.apiKey,
          chatId: typeof parsed.chatId === 'string' ? parsed.chatId : undefined,
          userId: typeof parsed.userId === 'string' ? parsed.userId : undefined,
          token: typeof parsed.token === 'string' ? parsed.token : undefined,
        }
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error(`Error reading or parsing config file at ${filePath}:`, error)
      }
    }
  }

  throw new Error(
    'Configuration file not found or invalid. Please create .z-ai-config in your project, home directory, or /etc.',
  )
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function chatHeaders(config: ZaiConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.apiKey}`,
    'X-Z-AI-From': 'Z',
  }
  if (config.chatId) headers['X-Chat-Id'] = config.chatId
  if (config.userId) headers['X-User-Id'] = config.userId
  if (config.token) headers['X-Token'] = config.token
  return headers
}

/**
 * Tek seferlik, akışsız chat tamamlama.
 * Her deneme kendi AbortSignal.timeout'u ile sınırlanır; toplam bütçe
 * chatWithRetry tarafından yönetilir.
 */
export async function chat(
  messages: ChatMessageDTO[],
  options: { signal?: AbortSignal } = {},
): Promise<string> {
  const config = await loadZaiConfig()
  const signal = combineSignals(options.signal, AbortSignal.timeout(AI_ATTEMPT_TIMEOUT_MS))

  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: chatHeaders(config),
    body: JSON.stringify({ messages, thinking: { type: 'disabled' } }),
    signal,
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new LLMRequestError(
      `AI sağlayıcısı ${response.status} döndürdü${detail ? `: ${detail.slice(0, 200)}` : ''}`,
      {
        status: response.status,
        retryable: isRetryableStatus(response.status),
        retryAfterMs: parseRetryAfter(response),
      },
    )
  }

  const completion = (await response.json()) as ChatCompletionResult
  const content = completion.choices?.[0]?.message?.content
  if (!content || !content.trim()) {
    throw new LLMRequestError('LLM boş yanıt döndürdü', { retryable: true })
  }
  return content
}

/**
 * Canlı web araması; SDK ile aynı `/functions/invoke` sözleşmesini kullanır.
 * Doğrudan fetch sayesinde 30 sn AbortSignal.timeout gerçekten isteği iptal eder.
 */
export async function search(
  query: string,
  num = 8,
  options: { signal?: AbortSignal } = {},
): Promise<WebSearchResult[]> {
  const config = await loadZaiConfig()
  const response = await fetch(`${config.baseUrl}/functions/invoke`, {
    method: 'POST',
    headers: chatHeaders(config),
    body: JSON.stringify({
      function_name: 'web_search',
      arguments: { query, num: Math.min(Math.max(num, 1), 10) },
    }),
    signal: combineSignals(options.signal, AbortSignal.timeout(WEB_SEARCH_TIMEOUT_MS)),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new LLMRequestError(
      `Web araması ${response.status} döndürdü${detail ? `: ${detail.slice(0, 200)}` : ''}`,
      { status: response.status, retryable: isRetryableStatus(response.status) },
    )
  }

  const payload = (await response.json()) as { result?: unknown }
  const results = Array.isArray(payload.result) ? payload.result : []
  return results
    .map((item) => {
      const result = item as Record<string, unknown>
      return {
        name: asString(result.name),
        url: asString(result.url),
        snippet: asString(result.snippet),
        host_name: asString(result.host_name),
        date: asString(result.date),
      }
    })
    .filter((item) => item.name || item.url)
}

export interface ChatRetryOptions<T> {
  label?: string
  validate?: (content: string) => T | null
}

/**
 * Analyzer/research/plan için ortak retry politikası:
 * - en fazla 2 deneme
 * - deneme başına 38 sn AbortSignal.timeout
 * - toplam 82 sn bütçe
 * - 408/425/429/5xx, ağ hatası, timeout veya doğrulanamayan yanıtta tekrar dene
 */
export async function chatWithRetry<T = string>(
  messages: ChatMessageDTO[],
  options: ChatRetryOptions<T> = {},
): Promise<T> {
  const label = options.label ?? 'LLM'
  const validate =
    options.validate ??
    ((content: string) => (content.trim() ? (content as unknown as T) : null))
  const deadline = Date.now() + AI_TOTAL_BUDGET_MS
  const budgetSignal = AbortSignal.timeout(AI_TOTAL_BUDGET_MS)
  let lastError: unknown = new LLMRequestError('LLM çağrısı başarısız', { retryable: true })

  for (let attempt = 1; attempt <= AI_MAX_ATTEMPTS; attempt++) {
    if (budgetSignal.aborted) break

    try {
      const content = await chat(messages, { signal: budgetSignal })
      const validated = validate(content)
      if (validated !== null) return validated
      lastError = new LLMRequestError('LLM yanıtı doğrulanamadı', { retryable: true })
      console.error(`[${label}] attempt ${attempt}: invalid response`)
    } catch (error) {
      lastError = error
      console.error(`[${label}] attempt ${attempt} failed:`, error)
    }

    if (attempt >= AI_MAX_ATTEMPTS || budgetSignal.aborted) break
    if (!isRetryableError(lastError)) break

    const remainingMs = deadline - Date.now()
    if (remainingMs <= 0) break
    const requestedDelay =
      lastError instanceof LLMRequestError && lastError.retryAfterMs !== undefined
        ? lastError.retryAfterMs
        : AI_RETRY_DELAY_MS
    const delayMs = Math.min(requestedDelay, remainingMs)
    if (delayMs >= remainingMs) break
    await new Promise((resolve) => setTimeout(resolve, delayMs))
  }

  if (budgetSignal.aborted) {
    throw new LLMRequestError(`LLM toplam süresi aşıldı (${AI_TOTAL_BUDGET_MS} ms)`, {
      retryable: false,
    })
  }
  throw lastError instanceof Error
    ? lastError
    : new LLMRequestError('LLM çağrısı başarısız', { retryable: false })
}

/**
 * Best-effort strict-JSON extraction from an LLM response.
 * Tries: 1) direct parse, 2) markdown-fence stripped, 3) slice between
 * the first '{' and the last '}'. Returns null when all attempts fail.
 */
export function extractJson<T = unknown>(raw: string): T | null {
  const candidates: string[] = [raw.trim()]
  const fenced = raw.replace(/```(?:json)?/gi, '').trim()
  if (fenced && fenced !== raw.trim()) candidates.push(fenced)
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start !== -1 && end > start) candidates.push(raw.slice(start, end + 1))
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as T
    } catch {
      continue
    }
  }
  return null
}
