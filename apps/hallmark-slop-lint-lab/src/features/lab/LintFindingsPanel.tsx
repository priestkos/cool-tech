import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { GroupedFindings } from "@/lib/tier-grouping"
import type { LintFinding } from "@/lib/lint-types"
import { stripWidthPrefix } from "@/lib/width-scrubber"

type Props = {
  grouped: GroupedFindings
  activeGate: string | null
  onSelectGate: (gate: string | null) => void
}

const tierLabel = {
  floor: "Floor",
  reflex: "Reflex",
  finish: "Finish",
} as const

function FindingList({
  items,
  activeGate,
  onSelectGate,
}: {
  items: LintFinding[]
  activeGate: string | null
  onSelectGate: (gate: string | null) => void
}) {
  if (!items.length) return <p className="text-sm text-muted-foreground">No findings in this tier.</p>
  return (
    <ul className="grid gap-2">
      {items.map((finding, index) => {
        const key = `${finding.gate}-${finding.line}-${index}`
        const active = activeGate === finding.gate
        return (
          <li key={key}>
            <button
              type="button"
              onClick={() => onSelectGate(active ? null : finding.gate)}
              className={`w-full rounded-md border px-3 py-2 text-left text-sm transition-colors ${active ? "border-primary bg-primary/10" : "border-border hover:bg-muted/50"}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={finding.grade === "FAIL" ? "destructive" : "secondary"}>
                  {finding.grade} {finding.gate}
                </Badge>
                <span className="text-muted-foreground">
                  {finding.file}:{finding.line}
                </span>
              </div>
              <p className="mt-1 text-foreground">{stripWidthPrefix(finding.evidence)}</p>
              <p className="mt-1 text-xs text-muted-foreground">fix: {finding.fix}</p>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function LintFindingsPanel({ grouped, activeGate, onSelectGate }: Props) {
  return (
    <div className="grid gap-4">
      {(Object.keys(tierLabel) as Array<keyof typeof tierLabel>).map((tier) => (
        <Card key={tier}>
          <CardHeader>
            <CardTitle>
              {tierLabel[tier]} <span className="text-muted-foreground">({grouped[tier].length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <FindingList items={grouped[tier]} activeGate={activeGate} onSelectGate={onSelectGate} />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}