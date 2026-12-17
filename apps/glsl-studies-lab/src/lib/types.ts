export type StudyKind = "Standalone" | "Hosted" | "Scene" | "Camera" | "Module"

export type StudyEntry = {
  id: string
  title: string
  collection: string
  kind: StudyKind
  shaderPath: string
  defaults: Record<string, number | number[]>
}

export type StudiesCatalog = {
  upstreamCommit: string
  studyCount: number
  studies: StudyEntry[]
}