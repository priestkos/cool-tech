import { spawn } from "node:child_process"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import { resolveNode26Bin } from "./node-path.ts"

export type TraceStepJson = {
  action: string | null
  label: string | null
  state: Record<string, string>
}

export type VerifyResult =
  | {
      ok: true
      tlaSpec: string
      result: {
        status: string
        generatedStates: number
        distinctStates: number
        depth: number
        elapsedMs: number
        violation: { name: string; trace: TraceStepJson[] } | null
        failure: { code: number; message: string } | null
      }
    }
  | { ok: false; error: string }

const workerPath = join(dirname(fileURLToPath(import.meta.url)), "verify-worker.mjs")
const MAX_SOURCE_BYTES = 96 * 1024

let inFlight = 0
const MAX_CONCURRENT = 2

export async function runVerify(source: string, fileName: string): Promise<VerifyResult> {
  const bytes = new TextEncoder().encode(source).byteLength
  if (bytes > MAX_SOURCE_BYTES) {
    return { ok: false, error: "Source exceeds 96 KB limit" }
  }

  const nodeBin = resolveNode26Bin()
  if (!nodeBin) {
    return {
      ok: false,
      error: "Node 26 not found. Set TLA_TS_NODE_BIN to a Node 26 binary.",
    }
  }

  while (inFlight >= MAX_CONCURRENT) {
    await new Promise((r) => setTimeout(r, 25))
  }
  inFlight += 1

  try {
    return await new Promise<VerifyResult>((resolve) => {
      const child = spawn(
        nodeBin,
        [workerPath],
        {
          stdio: ["pipe", "pipe", "pipe"],
          env: { ...process.env, NODE_NO_WARNINGS: "1" },
        },
      )

      let stdout = ""
      let stderr = ""
      child.stdout.on("data", (chunk: Buffer) => {
        stdout += chunk.toString("utf8")
      })
      child.stderr.on("data", (chunk: Buffer) => {
        stderr += chunk.toString("utf8")
      })

      child.on("error", (err) => {
        resolve({ ok: false, error: "Verification worker failed to start" })
        void err
      })

      child.on("close", (code) => {
        if (!stdout.trim()) {
          resolve({
            ok: false,
            error: "Verification worker returned no output",
          })
          return
        }
        try {
          const parsed = JSON.parse(stdout) as VerifyResult
          if (parsed.ok === false) {
            resolve(parsed)
            return
          }
          if (code !== 0 && parsed.ok !== true) {
            resolve({ ok: false, error: "Verification failed" })
            return
          }
          resolve(parsed)
        } catch {
          resolve({ ok: false, error: "Invalid verification worker response" })
        }
        if (stderr && code !== 0) {
          /* logged server-side only */
        }
      })

      child.stdin.write(JSON.stringify({ source, fileName }))
      child.stdin.end()
    })
  } finally {
    inFlight -= 1
  }
}