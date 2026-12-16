import { useEffect, useRef } from "react"
import type { LintFinding } from "@/lib/lint-types"
import { selectorsForFindings } from "@/lib/highlight-map"
import { publicUrl } from "@/lib/public-url"

type FixtureId = "sloppy" | "cleaned"

type Props = {
  fixture: FixtureId
  findings: LintFinding[]
  activeGate: string | null
}

const FIXTURE_SRC: Record<FixtureId, string> = {
  sloppy: publicUrl("fixtures/sloppy/index.html"),
  cleaned: publicUrl("fixtures/cleaned/index.html"),
}

const ALLOWED_SELECTORS = new Set([
  ".eyebrow",
  "h1",
  "h2",
  ".section-label",
  ".hero",
  ".card",
  "#signup",
  "#demo-form",
  ".subscribe",
  ".icon",
])

function clearHighlights(doc: Document) {
  for (const el of doc.querySelectorAll<HTMLElement>("[data-hm-highlight]")) {
    el.removeAttribute("data-hm-highlight")
    el.style.outline = ""
    el.style.outlineOffset = ""
    el.style.background = ""
  }
}

function applyHighlights(doc: Document, selectors: string[]) {
  clearHighlights(doc)
  selectors.forEach((sel, index) => {
    if (!ALLOWED_SELECTORS.has(sel)) return
    const hue = 40 + index * 12
    for (const node of doc.querySelectorAll<HTMLElement>(sel)) {
      node.setAttribute("data-hm-highlight", "1")
      node.style.outline = `2px solid oklch(62% 0.2 ${hue})`
      node.style.outlineOffset = "2px"
      node.style.background = `oklch(92% 0.08 ${hue} / 0.35)`
    }
  })
}

export function FixturePreview({ fixture, findings, activeGate }: Props) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)

  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return

    const apply = () => {
      const doc = iframe.contentDocument
      if (!doc) return
      const subset = activeGate ? findings.filter((f) => f.gate === activeGate) : []
      const selectors = selectorsForFindings(subset).filter((sel) => ALLOWED_SELECTORS.has(sel))
      applyHighlights(doc, selectors)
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
        src={FIXTURE_SRC[fixture]}
        className="h-[520px] w-full bg-white"
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  )
}