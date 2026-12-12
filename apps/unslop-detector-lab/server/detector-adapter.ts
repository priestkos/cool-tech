import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { findingsToSarif } from "./sarif.ts"
import { computeSlopScore } from "./score.ts"
import type { DetectorFinding, PlatformKind, UpstreamRule } from "./types.ts"

const require = createRequire(import.meta.url)
const detectPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../node_modules/unslop-anything/skills/unslop-anything/scripts/detect.js",
)
// eslint-disable-next-line @typescript-eslint/no-require-imports
const upstream = require(detectPath) as {
  scanSource: (text: string, file: string, options?: { kind?: PlatformKind }) => DetectorFinding[]
  rules: Array<{
    id: string
    severity: DetectorFinding["severity"]
    family: string
    message: string
    fix: string
    stacks?: string[]
    platforms?: string[]
  }>
  stackForFile: (file: string) => string | undefined
}

const SAFE_FILENAME =
  /^[\w.-]+\.(tsx|jsx|ts|js|mjs|cjs|vue|svelte|astro|html|htm|css|scss|less|kt|swift|dart|xml)$/i

const MAX_CODE_BYTES = 100 * 1024

export function sanitizeFilename(name: string): string {
  const normalized = name.replaceAll("\\", "/")
  if (normalized.includes("..") || normalized.includes("/")) {
    throw new Error("Filename must be a simple basename without path segments.")
  }
  const base = path.basename(normalized)
  if (!SAFE_FILENAME.test(base)) {
    throw new Error(
      "Filename must be a simple basename with a supported extension (e.g. Component.tsx).",
    )
  }
  return base
}

export function sanitizePlatform(value: unknown): PlatformKind {
  if (value === "web" || value === "mobile" || value === "universal") return value
  throw new Error("platform must be web, mobile, or universal")
}

export function listUpstreamRules(): UpstreamRule[] {
  return upstream.rules.map((r) => ({
    id: r.id,
    severity: r.severity,
    family: r.family,
    message: r.message,
    fix: r.fix,
    stacks: r.stacks ? [...r.stacks] : "all",
    platforms: r.platforms ? [...r.platforms] : "all",
  }))
}

export function filterRules(
  rules: UpstreamRule[],
  query: string,
  platform?: PlatformKind,
) {
  const q = query.trim().toLowerCase()
  return rules.filter((r) => {
    if (platform && r.platforms !== "all" && !r.platforms.includes(platform)) return false
    if (!q) return true
    return (
      r.id.toLowerCase().includes(q) ||
      r.family.toLowerCase().includes(q) ||
      r.message.toLowerCase().includes(q) ||
      r.fix.toLowerCase().includes(q)
    )
  })
}

export function runDetection(input: {
  code: string
  filename: string
  platform: PlatformKind
}) {
  const filename = sanitizeFilename(input.filename)
  const bytes = new TextEncoder().encode(input.code).byteLength
  if (bytes > MAX_CODE_BYTES) {
    throw new Error("Code exceeds 100 KB limit")
  }
  if (!upstream.stackForFile(filename)) {
    throw new Error("Unsupported file extension for the detector")
  }

  const findings = upstream.scanSource(input.code, filename, { kind: input.platform })
  const rules = listUpstreamRules()
  const score = computeSlopScore(findings)
  const json = {
    version: "3.5.0",
    filename,
    platform: input.platform,
    filesScanned: 1,
    findings,
    score,
  }
  const sarif = findingsToSarif(findings, rules, 1)

  return { findings, score, json, sarif }
}