export function summarizeChecks(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return null
  const checks = (raw as { checks?: Array<{ ok?: boolean }> }).checks
  if (!Array.isArray(checks) || checks.length === 0) return null
  const ok = checks.filter((c) => c.ok).length
  return `${ok}/${checks.length} in-graph checks passed`
}
