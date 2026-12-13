export type ReceiptDiagnostic = {
  code?: string
  severity?: string
  message?: string
  subject?: Record<string, unknown>
  supportedFixes?: string[]
}

export type RepairReceiptView = {
  ok: boolean
  headline: string
  stage?: string
  diagnostics: ReceiptDiagnostic[]
}

export function repairReceiptFromArchify(raw: unknown): RepairReceiptView {
  const receipt = (raw ?? {}) as Record<string, unknown>
  const ok = receipt.ok === true
  const diagnostics = Array.isArray(receipt.diagnostics)
    ? (receipt.diagnostics as ReceiptDiagnostic[])
    : []
  const headline =
    typeof receipt.error === 'string'
      ? receipt.error
      : ok
        ? 'Validation passed'
        : 'Validation failed'
  const stage = typeof receipt.stage === 'string' ? receipt.stage : undefined
  return { ok, headline, stage, diagnostics }
}