// Fichr AI — LLM & web araması köprüsü (Vercel/PostgreSQL sürümü)
// OpenAI uyumlu herhangi bir sağlayıcıyla çalışır (OpenAI, OpenRouter, Groq, Together vb.).
// Yapılandırma ortam değişkenleriyle yapılır:
//   AI_API_KEY      (zorunlu — AI özellikleri için; OPENAI_API_KEY de kabul edilir)
//   AI_BASE_URL     (opsiyonel — varsayılan https://api.openai.com/v1)
//   AI_MODEL        (opsiyonel — varsayılan gpt-4o-mini)
//   TAVILY_API_KEY  (opsiyonel — Canlı Araştırma için, https://tavily.com)

export interface ChatMessageDTO {
  role: 'user' | 'assistant'
  content: string
}

export interface WebSearchResult {
  name: string
  url: string
  snippet: string
  host_name: string
  date: string
}

interface ChatCompletionResult {
  choices?: Array<{
    message?: {
      content?: string | null
    }
  }>
}

interface TavilyResult {
  title?: unknown
  url?: unknown
  content?: unknown
  published_date?: unknown
}

function apiKey(): string {
  return (process.env.AI_API_KEY ?? process.env.OPENAI_API_KEY ?? '').trim()
}

function baseUrl(): string {
  return (process.env.AI_BASE_URL ?? 'https://api.openai.com/v1')
    .trim()
    .replace(/\/+$/, '')
}

function modelName(): string {
  return (process.env.AI_MODEL ?? 'gpt-4o-mini').trim()
}

/** AI metin üretimi yapılandırıldı mı? */
export function isLLMConfigured(): boolean {
  return apiKey().length > 0
}

/** Canlı web araması yapılandırıldı mı? */
export function isSearchConfigured(): boolean {
  return (process.env.TAVILY_API_KEY ?? '').trim().length > 0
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

function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function safeHost(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return ''
  }
}

/**
 * Tek seferlik, akışsız (non-streaming) chat tamamlama.
 * İlk mesaj 'assistant' rolündeyse (platform konvansiyonu) OpenAI uyumlu
 * sağlayıcılar için 'system' rolüne dönüştürülür.
 * Her deneme kendi AbortSignal.timeout'u ile sınırlanır; toplam bütçe
 * chatWithRetry tarafından yönetilir.
 */
export async function chat(
  messages: ChatMessageDTO[],
  options: { signal?: AbortSignal } = {},
): Promise<string> {
  const key = apiKey()
  if (!key) {
    throw new LLMRequestError('AI yapılandırılmamış: AI_API_KEY tanımlı değil', {
      retryable: false,
    })
  }

  const normalized = messages.map((message, index) =>
    index === 0 && message.role === 'assistant'
      ? { role: 'system' as const, content: message.content }
      : message,
  )

  const signal = combineSignals(options.signal, AbortSignal.timeout(AI_ATTEMPT_TIMEOUT_MS))
  const response = await fetch(`${baseUrl()}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: modelName(),
      messages: normalized,
      temperature: 0.7,
    }),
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
 * Canlı web araması (Tavily REST API).
 * Sonuç şekli, araştırma route'unun beklediği
 * { name, url, snippet, host_name, date } yapısıdır.
 */
export async function search(query: string, num = 8): Promise<WebSearchResult[]> {
  const key = (process.env.TAVILY_API_KEY ?? '').trim()
  if (!key) {
    throw new Error('Canlı araştırma yapılandırılmamış: TAVILY_API_KEY tanımlı değil')
  }

  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: key,
      query,
      max_results: Math.min(Math.max(num, 1), 10),
      search_depth: 'basic',
      include_answer: false,
    }),
    signal: AbortSignal.timeout(WEB_SEARCH_TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new Error(`Tavily ${response.status} döndürdü`)
  }

  const data = (await response.json()) as { results?: TavilyResult[] }
  const results = Array.isArray(data.results) ? data.results : []

  return results
    .map((item) => {
      const url = asString(item.url)
      return {
        name: asString(item.title),
        url,
        snippet: asString(item.content),
        host_name: url ? safeHost(url) : '',
        date: asString(item.published_date),
      }
    })
    .filter((item) => item.name || item.url)
}

/**
 * LLM yanıtından katı JSON çıkarma (en iyi çaba).
 * Sırayla dener: 1) doğrudan parse, 2) markdown çiti soyulmuş,
 * 3) ilk '{' ile son '}' arası dilim. Hepsi başarısızsa null döner.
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
