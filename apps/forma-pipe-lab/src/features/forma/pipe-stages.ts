export interface PipeStage {
  index: number
  label: string
  op: string
  code: string
}

function splitPipeChain(expr: string): string[] {
  const stages: string[] = []
  let depth = 0
  let current = ""

  for (const ch of expr) {
    if (ch === "(") depth += 1
    if (ch === ")") depth = Math.max(0, depth - 1)
    if (ch === "|" && depth === 0) {
      const piece = current.trim()
      if (piece) stages.push(piece)
      current = ""
      continue
    }
    current += ch
  }

  const tail = current.trim()
  if (tail) stages.push(tail)
  return stages
}

import { normalizeSourceLines } from "./source-lines"

function parseAssignments(source: string): {
  prefix: string
  partName: string
  chain: string
} {
  const lines = normalizeSourceLines(stripQueries(source))

  let partName = "part"
  let chain = "box(1,1,1)"
  const assignmentLines: string[] = []

  for (const line of lines) {
    const match = line.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/)
    if (match) {
      assignmentLines.push(line)
      partName = match[1] ?? partName
      chain = match[2] ?? chain
    }
  }

  if (assignmentLines.length === 0) {
    return { prefix: "", partName, chain: source.trim() }
  }

  const prefix = assignmentLines.slice(0, -1).join("\n")
  return { prefix, partName, chain }
}

export function buildPipeStages(source: string): PipeStage[] {
  const { prefix, partName, chain } = parseAssignments(source)
  const ops = splitPipeChain(chain)
  if (ops.length === 0) {
    return []
  }

  return ops.map((op, index) => {
    const cumulative = ops.slice(0, index + 1).join(" | ")
    const main = `${partName} = ${cumulative}`
    const code = prefix ? `${prefix}\n${main}` : main
    const short = op.length > 48 ? `${op.slice(0, 45).trimEnd()}…` : op
    return {
      index,
      label: `Step ${index + 1}`,
      op: short,
      code,
    }
  })
}

function stripQueries(source: string): string {
  return source
    .split("\n")
    .filter((line) => !/^\s*(section|clearance)\s*\(/.test(line.trim()))
    .join("\n")
}

export function codeForStage(source: string, stageIndex: number): string {
  const stages = buildPipeStages(source)
  const stage = stages[stageIndex]
  if (!stage) {
    return source
  }
  return stage.code
}