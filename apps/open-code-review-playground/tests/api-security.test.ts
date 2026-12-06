import { describe, expect, test } from "bun:test"
import { existsSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { withPastedDiffWorkspace, WorkspaceError } from "../server/diff-repo.ts"
import { handleRequest } from "../server/index.ts"

function diffFor(path: string) {
  return (
    `diff --git a/${path} b/${path}\n` +
    `--- a/${path}\n` +
    `+++ b/${path}\n` +
    "@@ -1,1 +1,1 @@\n" +
    "-old\n" +
    "+new\n"
  )
}

describe("pasted diff paths", () => {
  test("a ../ path cannot write outside the temporary workspace", async () => {
    const name = `ocr-escape-${process.pid}-${Date.now()}.txt`
    const escaped = join(tmpdir(), name)
    rmSync(escaped, { force: true })

    let caught: unknown
    try {
      await withPastedDiffWorkspace(diffFor(`../${name}`), async () => undefined)
    } catch (err) {
      caught = err
    }

    const written = existsSync(escaped)
    rmSync(escaped, { force: true })
    expect(written).toBe(false)
    expect(caught).toBeInstanceOf(WorkspaceError)
    expect((caught as WorkspaceError).status).toBe(422)
  })

  for (const path of ["/etc/passwd-copy", ".git/config", "src/../../x", "C:/x.txt", "src\\..\\x"]) {
    test(`rejects unsafe path ${path}`, async () => {
      await expect(withPastedDiffWorkspace(diffFor(path), async () => undefined)).rejects.toThrow(
        "Invalid file path",
      )
    })
  }
})

function post(headers: Record<string, string>, body = "{}") {
  return new Request("http://127.0.0.1:3955/api/analyze", { method: "POST", headers, body })
}

describe("cross-origin requests", () => {
  test("a POST from another site is refused before it is processed", async () => {
    const res = await handleRequest(
      post({ "Content-Type": "application/json", Origin: "https://evil.example" }),
    )
    expect(res.status).toBe(403)
  })

  test("a text/plain POST (sent cross-site without preflight) is refused", async () => {
    const res = await handleRequest(post({ "Content-Type": "text/plain" }))
    expect(res.status).toBe(415)
  })

  test("responses no longer grant CORS to any origin", async () => {
    const res = await handleRequest(new Request("http://127.0.0.1:3955/api/nope"))
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull()
  })

  test("the app's own JSON POST through the Vite proxy still reaches the handler", async () => {
    const res = await handleRequest(
      post({ "Content-Type": "application/json", Origin: "http://localhost:5173" }),
    )
    // 400 = passed the guard and hit body validation ("sampleId or diff is required").
    expect(res.status).toBe(400)
  })
})
