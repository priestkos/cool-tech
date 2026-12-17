import type { StudyEntry } from "@/lib/types"

export function filterStudies(
  studies: StudyEntry[],
  query: string,
  collection: string,
): StudyEntry[] {
  const words = query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0)
  return studies.filter((study) => {
    if (collection && study.collection !== collection) return false
    const haystack = `${study.id} ${study.title} ${study.collection}`.toLowerCase()
    return words.every((word) => haystack.includes(word))
  })
}