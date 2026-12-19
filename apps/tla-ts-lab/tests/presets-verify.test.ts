import { describe, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { PRESETS } from "../src/lib/presets.ts"
import { resolveNode26Bin } from "../server/node-path.ts"

const repoApp = join(import.meta.dir, "..")
const worker = join(repoApp, "server/verify-worker.mjs")

function verifyFile(source: string, fileName: string) {
  const nodeBin = resolveNode26Bin()
  if (!nodeBin) {
    throw new Error("Node 26 required for tests — install via nvm or set TLA_TS_NODE_BIN")
  }
  const result = spawnSync(nodeBin, [worker], {
    cwd: repoApp,
    input: JSON.stringify({ source, fileName }),
    encoding: "utf8",
    env: { ...process.env, NODE_NO_WARNINGS: "1" },
  })
  expect(result.status).toBe(0)
  return JSON.parse(result.stdout) as {
    ok: boolean
    result?: { status: string }
    error?: string
  }
}

describe("tla@0.0.21 preset verification", () => {
  test("worker exists", () => {
    expect(existsSync(worker)).toBe(true)
  })

  for (const preset of PRESETS) {
    test(`${preset.id} buggy finds a violation`, () => {
      const out = verifyFile(preset.buggy, preset.fileName)
      expect(out.ok).toBe(true)
      expect(out.result?.status).not.toBe("success")
    })

    test(`${preset.id} fixed passes model checking`, () => {
      const out = verifyFile(preset.fixed, preset.fileName)
      expect(out.ok).toBe(true)
      expect(out.result?.status).toBe("success")
    })
  }
})