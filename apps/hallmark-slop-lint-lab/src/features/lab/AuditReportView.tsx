import { formatAuditReport } from "@/lib/audit-report"
import type { LintFinding } from "@/lib/lint-types"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

type Props = {
  findings: LintFinding[]
}

export function AuditReportView({ findings }: Props) {
  const report = formatAuditReport(findings)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit report (upstream before.txt shape)</CardTitle>
        <p className="text-sm text-muted-foreground">
          Findings grouped by Floor, Reflex and Finish with file:line, evidence and fix lines.
        </p>
      </CardHeader>
      <CardContent>
        <pre className="max-h-[560px] overflow-auto rounded-md border border-border bg-muted/30 p-4 text-xs leading-relaxed whitespace-pre-wrap">
          {report || "No findings for this fixture at the selected viewport."}
        </pre>
      </CardContent>
    </Card>
  )
}