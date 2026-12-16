import { fetchJson } from "@/lib/fetch-json"
import type { FixtureId, LintReport } from "@/lib/lint-types"
import { publicUrl } from "@/lib/public-url"

const FIXTURE_IDS: FixtureId[] = ["sloppy", "cleaned"]

export function isFixtureId(value: string): value is FixtureId {
  return FIXTURE_IDS.includes(value as FixtureId)
}

export async function loadLintReport(fixture: FixtureId): Promise<LintReport> {
  const url = publicUrl(`lint/${fixture}.json`)
  const data = await fetchJson<LintReport>(url)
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