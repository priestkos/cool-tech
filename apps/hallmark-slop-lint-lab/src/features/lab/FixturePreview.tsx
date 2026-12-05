import { useEffect, useRef } from "react"
import type { LintFinding } from "@/lib/lint-types"
import { selectorsForFindings } from "@/lib/highlight-map"

type Props = {
  fixture: "sloppy" | "cleaned"
  findings: LintFinding[]
  activeGate: string | null
}

const OVERLAY_ID = "hm-lint-overlay-style"

export function FixturePreview({ fixture, findings, activeGate }: Props) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    const apply = () => {
      const doc = iframe.contentDocument
      if (!doc) return
      let style = doc.getElementById(OVERLAY_ID)
      if (!style) {
        style = doc.createElement("style")
        style.id = OVERLAY_ID
        doc.head.appendChild(style)
      }
      const subset = activeGate ? findings.filter((f) => f.gate === activeGate) : []
      const selectors = selectorsForFindings(subset)
      const rules = selectors
        .map(
          (sel, index) =>
            `${sel} { outline: 2px solid oklch(62% 0.2 ${40 + index * 12}); outline-offset: 2px; background: oklch(92% 0.08 ${40 + index * 12} / 0.35); }`,
        )
        .join("\n")
      style.textContent = rules
    }

    iframe.addEventListener("load", apply)
    apply()
    return () => iframe.removeEventListener("load", apply)
  }, [findings, activeGate])

  return (
    <div className="relative overflow-hidden rounded-md border border-border bg-muted/30">
      <iframe
        ref={iframeRef}
        title={`${fixture} fixture`}
        src={`/fixtures/${fixture}/index.html`}
        className="h-[520px] w-full bg-white"
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  )
}