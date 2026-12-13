import { type DiagramType, isDiagramType } from "./diagram-types"

export type MockMatch = {
  type: DiagramType
  fixtureFile: string
  reason: string
}

const KEYWORD_RULES: { pattern: RegExp; type: DiagramType; fixture: string; reason: string }[] = [
  {
    pattern: /\b(sequence|oauth|401|bearer|token refresh)\b/i,
    type: "sequence",
    fixture: "example-sequence.html",
    reason: "Matched sequence / OAuth keywords",
  },
  {
    pattern: /\b(architecture|frontend|api|redis|cache|microservice)\b/i,
    type: "architecture",
    fixture: "example-architecture.html",
    reason: "Matched architecture stack keywords",
  },
  {
    pattern: /\b(sankey|flow volume)\b/i,
    type: "sankey",
    fixture: "example-sankey.html",
    reason: "Matched sankey keywords",
  },
  {
    pattern: /\b(gantt|schedule|timeline|roadmap)\b/i,
    type: "gantt",
    fixture: "example-gantt.html",
    reason: "Matched schedule keywords",
  },
  {
    pattern: /\b(funnel|procedure)\b/i,
    type: "procedure-chart",
    fixture: "example-procedure-chart.html",
    reason: "Matched funnel / procedure keywords",
  },
  {
    pattern: /\b(packet|tcp|udp|header)\b/i,
    type: "packet-structure",
    fixture: "example-packet-structure.html",
    reason: "Matched packet structure keywords",
  },
  {
    pattern: /\b(quadrant|2x2|impact|effort)\b/i,
    type: "quadrant",
    fixture: "example-quadrant.html",
    reason: "Matched quadrant keywords",
  },
  {
    pattern: /\b(er|entity|schema|database)\b/i,
    type: "er",
    fixture: "example-er.html",
    reason: "Matched data model keywords",
  },
  {
    pattern: /\b(flowchart|branch|decision)\b/i,
    type: "flowchart",
    fixture: "example-flowchart.html",
    reason: "Matched flowchart keywords",
  },
]

export function matchMockDescribe(input: string): MockMatch | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(trimmed)) {
      return { type: rule.type, fixtureFile: rule.fixture, reason: rule.reason }
    }
  }
  const typeGuess = trimmed.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "")
  if (isDiagramType(typeGuess)) {
    return {
      type: typeGuess,
      fixtureFile: `example-${typeGuess}.html`,
      reason: `Matched diagram type slug "${typeGuess}"`,
    }
  }
  return null
}