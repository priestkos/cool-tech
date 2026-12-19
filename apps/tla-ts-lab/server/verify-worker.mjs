/**
 * Runs under Node 26 only. Reads one JSON payload from stdin, writes JSON result to stdout.
 */
import { readFileSync } from "node:fs"
import { compile, check, formatValue } from "tla"

function formatState(state) {
  return Object.fromEntries(
    Object.entries(state).map(([key, value]) => [key, formatValue(value)]),
  )
}

function pickTlaDisplay(preparedModules, config) {
  const programCode = preparedModules.find((m) => m.name === "ProgramCode")
  const chunks = []
  if (programCode?.text) {
    chunks.push(programCode.text)
  }
  if (config) {
    chunks.push("\n(* --- TLC configuration --- *)\n", config)
  }
  return chunks.join("\n")
}

async function main() {
  const raw = readFileSync(0, "utf8")
  const body = JSON.parse(raw)
  const { source, fileName } = body
  if (typeof source !== "string" || typeof fileName !== "string") {
    process.stdout.write(JSON.stringify({ ok: false, error: "Invalid payload" }))
    process.exit(1)
  }

  const major = process.versions.node.split(".")[0]
  if (major !== "26") {
    process.stdout.write(
      JSON.stringify({
        ok: false,
        error: `Node 26 required for TLA-ts host capture (got Node ${process.versions.node})`,
      }),
    )
    process.exit(1)
  }

  try {
    const t0 = performance.now()
    const spec = await compile({ source, fileName })
    const tlaSpec = pickTlaDisplay(spec.preparedModules, spec.config)
    const result = await check({
      source: spec.source,
      config: spec.config,
      preparedModules: spec.preparedModules,
      loadModule: spec.loadModule,
      workers: 1,
    })
    const elapsedMs = Math.round(performance.now() - t0)

    const payload = {
      ok: true,
      tlaSpec,
      result: {
        status: result.status,
        generatedStates: result.generatedStates,
        distinctStates: result.distinctStates,
        depth: result.depth,
        elapsedMs,
        violation: result.violation
          ? {
              name: result.violation.name,
              trace: result.violation.trace.map((step) => ({
                action: step.action ?? null,
                label: step.label ?? null,
                state: formatState(step.state),
              })),
            }
          : null,
        failure: result.failure
          ? { code: result.failure.code, message: result.failure.message }
          : null,
      },
    }
    process.stdout.write(JSON.stringify(payload))
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    process.stdout.write(JSON.stringify({ ok: false, error: message }))
    process.exit(1)
  }
}

main()