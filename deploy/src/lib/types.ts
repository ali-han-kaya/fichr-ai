// Fichr AI — shared DTO types (backend serializes to these; frontend consumes them)

export type Stage = 'SPARK' | 'RESEARCHED' | 'ANALYZED' | 'READY'

export const STAGES: Stage[] = ['SPARK', 'RESEARCHED', 'ANALYZED', 'READY']

export function isStage(value: unknown): value is Stage {
  return typeof value === 'string' && (STAGES as string[]).includes(value)
}

const STAGE_ORDER: Record<Stage, number> = {
  SPARK: 0,
  RESEARCHED: 1,
  ANALYZED: 2,
  READY: 3,
}

/** Current stages that a transition to `target` may advance from. */
export function stagesBefore(target: Stage): Stage[] {
  return STAGES.filter((stage) => STAGE_ORDER[stage] < STAGE_ORDER[target])
}

export interface SourceDTO {
  id: string
  title: string
  url: string
  snippet: string
  host: string
  date: string
}

export interface ResearchRunDTO {
  id: string
  query: string
  summary: string
  createdAt: string
  sources: SourceDTO[]
}

export interface AnalysisDTO {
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
  createdAt: string
}

export interface PlanDTO {
  id: string
  content: string
  createdAt: string
}

export interface IdeaDTO {
  id: string
  title: string
  description: string
  category: string
  tags: string
  stage: Stage
  createdAt: string
  updatedAt: string
  analysis: AnalysisDTO | null
  plan: PlanDTO | null
  research: ResearchRunDTO[]
}

export interface StatsDTO {
  total: number
  ready: number
  avgScore: number
  stageCounts: Record<Stage, number>
  recent: { id: string; title: string; stage: Stage }[]
}

/** PATCH /api/ideas/[id] — partial update body (all fields optional, at least one required) */
export interface PatchIdeaInput {
  title?: string
  description?: string
  category?: string
  tags?: string
}

/** GET /api/ideas/[id]/export — Turkish markdown dossier + suggested download filename */
export interface ExportDTO {
  markdown: string
  filename: string
}
