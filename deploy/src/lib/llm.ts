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
 * Boş yanıt hata fırlatır — çağıran taraf yeniden dener/hata yönetir.
 */
export async function chat(messages: ChatMessageDTO[]): Promise<string> {
  const key = apiKey()
  if (!key) {
    throw new Error('AI yapılandırılmamış: AI_API_KEY tanımlı değil')
  }

  const normalized = messages.map((message, index) =>
    index === 0 && message.role === 'assistant'
      ? { role: 'system' as const, content: message.content }
      : message,
  )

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
    signal: AbortSignal.timeout(90_000),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(
      `AI sağlayıcısı ${response.status} döndürdü${detail ? `: ${detail.slice(0, 200)}` : ''}`,
    )
  }

  const completion = (await response.json()) as ChatCompletionResult
  const content = completion.choices?.[0]?.message?.content
  if (!content || !content.trim()) {
    throw new Error('LLM boş yanıt döndürdü')
  }
  return content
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
    signal: AbortSignal.timeout(30_000),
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
