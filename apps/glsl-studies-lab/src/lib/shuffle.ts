import type { StudyEntry } from "@/lib/types"

export function randomIndex(length: number, nextUint32: () => number): number {
  if (length <= 0) return 0
  if (length === 1) return 0
  const max = 0x1_0000_0000
  const limit = max - (max % length)
  let sample = 0
  do {
    sample = nextUint32()
  } while (sample >= limit)
  return sample % length
}

export function pickRandomStudy(
  pool: StudyEntry[],
  currentId: string | null,
  nextUint32: () => number,
): StudyEntry | null {
  if (pool.length === 0) return null
  if (pool.length === 1) return pool[0] ?? null
  const withoutCurrent =
    currentId != null ? pool.filter((study) => study.id !== currentId) : pool
  const candidates = withoutCurrent.length > 0 ? withoutCurrent : pool
  const index = randomIndex(candidates.length, nextUint32)
  return candidates[index] ?? null
}