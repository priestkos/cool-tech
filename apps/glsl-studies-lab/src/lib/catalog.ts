import catalogJson from "../generated/catalog.json"
import type { StudiesCatalog, StudyEntry } from "@/lib/types"

const catalog = catalogJson as unknown as StudiesCatalog

export function getCatalog(): StudiesCatalog {
  return catalog
}

export function listStudies(): StudyEntry[] {
  return catalog.studies
}

export function listCollections(studies: StudyEntry[]): string[] {
  return [...new Set(studies.map((s) => s.collection))].sort()
}

export function resolveShaderUrl(shaderPath: string): string {
  const base = import.meta.env.BASE_URL
  const normalized = shaderPath.replace(/^\//, "")
  return `${base}${normalized}`
}