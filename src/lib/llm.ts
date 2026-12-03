import ZAI from 'z-ai-web-dev-sdk'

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

/**
 * Single non-streaming chat completion (thinking disabled).
 * System prompts are sent with role 'assistant' (platform convention).
 * Throws when the model returns an empty response — callers handle retries/errors.
 */
export async function chat(messages: ChatMessageDTO[]): Promise<string> {
  const zai = await ZAI.create()
  const completion = (await zai.chat.completions.create({
    messages,
    thinking: { type: 'disabled' },
  })) as ChatCompletionResult
  const content = completion.choices?.[0]?.message?.content
  if (!content || !content.trim()) {
    throw new Error('LLM boş yanıt döndürdü')
  }
  return content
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
