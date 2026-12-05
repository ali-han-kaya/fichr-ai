"use client"

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ExportDTO, IdeaDTO, PatchIdeaInput, StatsDTO } from '@/lib/types'

/** Thrown for every non-2xx response; message = server `error` field when present. */
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function fetchJSON<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
  })

  let data: unknown = null
  try {
    data = await res.json()
  } catch {
    // body empty or invalid JSON
  }

  if (!res.ok) {
    const serverMessage =
      data && typeof data === 'object' && 'error' in data &&
      typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `İstek başarısız oldu (${res.status})`
    throw new ApiError(serverMessage, res.status)
  }

  return data as T
}

export function useIdeas() {
  return useQuery<IdeaDTO[], Error>({
    queryKey: ['ideas'],
    queryFn: async () => {
      const data = await fetchJSON<{ ideas: IdeaDTO[] }>('/api/ideas')
      return data.ideas ?? []
    },
  })
}

export function useStats() {
  return useQuery<StatsDTO, Error>({
    queryKey: ['stats'],
    queryFn: async () => {
      const data = await fetchJSON<{ stats: StatsDTO }>('/api/stats')
      return data.stats
    },
  })
}

export interface CreateIdeaInput {
  title: string
  description: string
  category?: string
  tags?: string
}

function useInvalidateFichr() {
  const qc = useQueryClient()
  return React.useCallback(() => {
    qc.invalidateQueries({ queryKey: ['ideas'] })
    qc.invalidateQueries({ queryKey: ['stats'] })
  }, [qc])
}

export function useCreateIdea() {
  const qc = useQueryClient()
  return useMutation<{ idea: IdeaDTO }, Error, CreateIdeaInput>({
    mutationFn: (input) =>
      fetchJSON<{ idea: IdeaDTO }>('/api/ideas', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: ({ idea }) => {
      // Seed the cache BEFORE invalidation so the new idea is visible to the
      // selection-validity check immediately (prevents auto-select race).
      qc.setQueryData<IdeaDTO[]>(['ideas'], (old) =>
        old ? [idea, ...old] : [idea]
      )
      qc.invalidateQueries({ queryKey: ['ideas'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
    },
  })
}

export function useDeleteIdea() {
  const invalidate = useInvalidateFichr()
  return useMutation<{ ok: boolean }, Error, string>({
    mutationFn: (id) =>
      fetchJSON<{ ok: boolean }>(`/api/ideas/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}

export function useAnalyzeIdea() {
  const invalidate = useInvalidateFichr()
  return useMutation<{ idea: IdeaDTO }, Error, { id: string }>({
    mutationFn: ({ id }) =>
      fetchJSON<{ idea: IdeaDTO }>(`/api/ideas/${id}/analyze`, {
        method: 'POST',
      }),
    onSuccess: invalidate,
    onError: (error) => {
      // Another tab may have created the analysis; refresh the panel out of its empty state.
      if (error instanceof ApiError && error.status === 409) {
        invalidate()
      }
    },
  })
}

export function useResearchIdea() {
  const invalidate = useInvalidateFichr()
  return useMutation<{ idea: IdeaDTO }, Error, { id: string; query?: string }>({
    mutationFn: ({ id, query }) =>
      fetchJSON<{ idea: IdeaDTO }>(`/api/ideas/${id}/research`, {
        method: 'POST',
        body: JSON.stringify({ query }),
      }),
    onSuccess: invalidate,
  })
}

export function usePlanIdea() {
  const invalidate = useInvalidateFichr()
  return useMutation<{ idea: IdeaDTO }, Error, { id: string }>({
    mutationFn: ({ id }) =>
      fetchJSON<{ idea: IdeaDTO }>(`/api/ideas/${id}/plan`, {
        method: 'POST',
      }),
    onSuccess: invalidate,
  })
}

/** Partial update (v2). Payload is already diffed by the caller; PATCH /api/ideas/[id]. */
export function usePatchIdea() {
  const invalidate = useInvalidateFichr()
  return useMutation<{ idea: IdeaDTO }, Error, PatchIdeaInput & { id: string }>({
    mutationFn: ({ id, ...patch }) =>
      fetchJSON<{ idea: IdeaDTO }>(`/api/ideas/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: invalidate,
  })
}

/** Markdown föy (dossier) export — returns {markdown, filename}; invalidates nothing. */
export function useExportIdea() {
  return useMutation<ExportDTO, Error, string>({
    mutationFn: (id) => fetchJSON<ExportDTO>(`/api/ideas/${id}/export`),
  })
}
