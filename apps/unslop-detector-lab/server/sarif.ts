import type { DetectorFinding, UpstreamRule } from "./types.ts"

const SARIF_LEVEL = {
  critical: "error",
  noticeable: "warning",
  minor: "note",
} as const

function sarifUri(file: string) {
  if (file.startsWith("/")) {
    return `file://${encodeURI(file)}`
  }
  return file.split("/").map(encodeURIComponent).join("/")
}

export function findingsToSarif(
  findings: DetectorFinding[],
  rules: UpstreamRule[],
  filesScanned: number,
) {
  const index = new Map(rules.map((r, i) => [r.id, i]))
  const invocation = { executionSuccessful: true as const }
  return {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "unslop-anything",
            informationUri: "https://github.com/erkamyaman/unslop-anything",
            version: "3.5.0",
            rules: rules.map((r) => ({
              id: r.id,
              shortDescription: { text: r.message },
              fullDescription: { text: `${r.message} ${r.fix}` },
              help: { text: r.fix },
              defaultConfiguration: { level: SARIF_LEVEL[r.severity] },
              properties: { family: r.family, severity: r.severity },
            })),
          },
        },
        invocations: [invocation],
        properties: { filesScanned },
        results: findings.map((f) => ({
          ruleId: f.rule,
          ruleIndex: index.get(f.rule),
          level: SARIF_LEVEL[f.severity],
          message: { text: f.message },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: sarifUri(f.file) },
                region: { startLine: f.line, snippet: { text: f.snippet } },
              },
            },
          ],
        })),
      },
    ],
  }
}