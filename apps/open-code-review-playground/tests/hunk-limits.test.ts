import { describe, expect, test } from "bun:test"
import { parsePatch } from "diff"
import { buildPreImageFromHunks, withPastedDiffWorkspace, WorkspaceError } from "../server/diff-repo.ts"

function patchAt(oldStart: number, oldLines: number, newStart = 1, newLines = 1) {
  return {
    oldFileName: "a/file.txt", newFileName: "b/file.txt",
    oldHeader: undefined, newHeader: undefined,
    hunks: [{ oldStart, oldLines, newStart, newLines, lines: ["-old", "+new"] }],
  }
}

function fileDiff(name: string) {
  return `diff --git a/${name} b/${name}\n--- a/${name}\n+++ b/${name}\n@@ -1,1 +1,1 @@\n-old\n+new\n`
}

describe("pasted diff hunk limits", () => {
  test("rejects a short diff requesting over 100,000 old lines", async () => {
    const diff = "--- a/file.txt\n+++ b/file.txt\n@@ -100001,1 +1,1 @@\n-old\n+new\n"
    await expect(withPastedDiffWorkspace(diff, async () => undefined)).rejects.toMatchObject({
      status: 413,
    })
  })

  test("rejects enormous hunk ranges even for new files", async () => {
    const diff = "--- /dev/null\n+++ b/new.txt\n@@ -0,0 +100001,1 @@\n+new\n"
    await expect(withPastedDiffWorkspace(diff, async () => undefined)).rejects.toMatchObject({ status: 413 })
  })

  test("rejects unsafe starts and counts before allocating", () => {
    for (const patch of [
      patchAt(Number.MAX_SAFE_INTEGER + 1, 1),
      patchAt(1, Number.MAX_SAFE_INTEGER + 1),
      patchAt(1, 1, Number.MAX_SAFE_INTEGER + 1, 1),
      patchAt(1, 1, 1, Number.MAX_SAFE_INTEGER + 1),
      patchAt(-1, 1),
    ]) {
      expect(() => buildPreImageFromHunks(patch)).toThrow(WorkspaceError)
    }
  })

  test("allows normal zero-line insertion hunks", () => {
    const patch = parsePatch("--- a/file.txt\n+++ b/file.txt\n@@ -0,0 +1,1 @@\n+new\n")[0]!
    expect(buildPreImageFromHunks(patch)).toBe("")
  })

  test("rejects a start plus count that lands past line 100000", () => {
    expect(() => buildPreImageFromHunks(patchAt(100_000, 2))).toThrow(WorkspaceError)
    expect(() => buildPreImageFromHunks(patchAt(1, 1, 100_000, 2))).toThrow(WorkspaceError)
  })

  test("rejects a zero start unless the count is also zero", () => {
    expect(() => buildPreImageFromHunks(patchAt(0, 1))).toThrow(WorkspaceError)
  })

  test("rejects a negative count", () => {
    expect(() => buildPreImageFromHunks(patchAt(1, -1))).toThrow(WorkspaceError)
  })

  test("builds a pre-image that ends on line 100000", () => {
    const pre = buildPreImageFromHunks(patchAt(100_000, 1))
    const lines = pre.slice(0, -1).split("\n")
    expect(pre.length).toBe(100_003)
    expect(pre.endsWith("old\n")).toBe(true)
    expect(lines).toHaveLength(100_000)
    expect(lines[99_999]).toBe("old")
  })

  test("rejects 11 files before any repo work", async () => {
    const diff = Array.from({ length: 11 }, (_, index) => fileDiff(`file-${index}.txt`)).join("")
    expect(parsePatch(diff)).toHaveLength(11)
    const error = await withPastedDiffWorkspace(diff, async () => {
      throw new Error("workspace callback ran")
    }).then(() => undefined, (caught: unknown) => caught)
    expect(error).toBeInstanceOf(WorkspaceError)
    const rejection = error as WorkspaceError
    expect(rejection.status).toBe(413)
    expect(rejection.message).toContain("10 files")
    expect(rejection.message.includes("hunk line range")).toBe(false)
  })
})
