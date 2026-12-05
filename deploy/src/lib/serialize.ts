import type { Prisma } from '@prisma/client'
import {
  type AnalysisDTO,
  type IdeaDTO,
  type PlanDTO,
  type ResearchRunDTO,
  type SourceDTO,
  type Stage,
  isStage,
} from '@/lib/types'

/**
 * Canonical include for loading an Idea with all relations.
 * Research runs are newest-first; sources keep their insertion (rank) order.
 */
export const ideaInclude = {
  analysis: true,
  plan: true,
  research: {
    orderBy: { createdAt: 'desc' },
    include: { sources: true },
  },
} satisfies Prisma.IdeaInclude

export type IdeaWithRelations = Prisma.IdeaGetPayload<{ include: typeof ideaInclude }>

export function asStage(value: string): Stage {
  return isStage(value) ? value : 'SPARK'
}

export function serializeSource(source: {
  id: string
  title: string
  url: string
  snippet: string
  host: string
  date: string
}): SourceDTO {
  return {
    id: source.id,
    title: source.title,
    url: source.url,
    snippet: source.snippet,
    host: source.host,
    date: source.date,
  }
}

export function serializeResearchRun(
  run: Prisma.ResearchRunGetPayload<{ include: { sources: true } }>,
): ResearchRunDTO {
  return {
    id: run.id,
    query: run.query,
    summary: run.summary,
    createdAt: run.createdAt.toISOString(),
    sources: run.sources.map(serializeSource),
  }
}

export function serializeAnalysis(analysis: {
  id: string
  score: number
  novelty: number
  feasibility: number
  market: number
  risk: number
  verdict: string
  strengths: string
  weaknesses: string
  suggestions: string
  createdAt: Date
}): AnalysisDTO {
  return {
    id: analysis.id,
    score: analysis.score,
    novelty: analysis.novelty,
    feasibility: analysis.feasibility,
    market: analysis.market,
    risk: analysis.risk,
    verdict: analysis.verdict,
    strengths: analysis.strengths,
    weaknesses: analysis.weaknesses,
    suggestions: analysis.suggestions,
    createdAt: analysis.createdAt.toISOString(),
  }
}

export function serializePlan(plan: { id: string; content: string; createdAt: Date }): PlanDTO {
  return {
    id: plan.id,
    content: plan.content,
    createdAt: plan.createdAt.toISOString(),
  }
}

export function serializeIdea(idea: IdeaWithRelations): IdeaDTO {
  return {
    id: idea.id,
    title: idea.title,
    description: idea.description,
    category: idea.category,
    tags: idea.tags,
    stage: asStage(idea.stage),
    createdAt: idea.createdAt.toISOString(),
    updatedAt: idea.updatedAt.toISOString(),
    analysis: idea.analysis ? serializeAnalysis(idea.analysis) : null,
    plan: idea.plan ? serializePlan(idea.plan) : null,
    research: idea.research.map(serializeResearchRun),
  }
}
