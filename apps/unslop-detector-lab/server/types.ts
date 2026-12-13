export type PlatformKind = "web" | "mobile" | "universal"

export type DetectorFinding = {
  rule: string
  family: string
  severity: "critical" | "noticeable" | "minor"
  file: string
  line: number
  snippet: string
  message: string
  fix: string
}

export type UpstreamRule = {
  id: string
  severity: DetectorFinding["severity"]
  family: string
  message: string
  fix: string
  stacks: string[] | "all"
  platforms: string[] | "all"
}