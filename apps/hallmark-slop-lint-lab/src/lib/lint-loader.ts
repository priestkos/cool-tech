import type { FixtureId, LintReport } from "@/lib/lint-types"

const FIXTURE_IDS: FixtureId[] = ["sloppy", "cleaned"]

export function isFixtureId(value: string): value is FixtureId {
  return FIXTURE_IDS.includes(value as FixtureId)
}

export async function loadLintReport(fixture: FixtureId): Promise<LintReport> {
  const res = await fetch(`/lint/${fixture}.json`)
  if (!res.ok) {
    throw new Error(`Failed to load lint report for ${fixture}: HTTP ${res.status}`)
  }
  const data = (await res.json()) as LintReport
  if (!data.summary || !Array.isArray(data.findings)) {
    throw new Error(`Invalid lint report shape for ${fixture}`)
  }
  return data
}

export async function loadAllLintReports(): Promise<Record<FixtureId, LintReport>> {
  const entries = await Promise.all(
    FIXTURE_IDS.map(async (id) => [id, await loadLintReport(id)] as const),
  )
  return Object.fromEntries(entries) as Record<FixtureId, LintReport>
}