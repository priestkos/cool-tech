import { describe, expect, test } from "bun:test"
import { parsePatch } from "diff"
import { buildPreImageFromHunks, withPastedDiffWorkspace, WorkspaceError } from "../server/diff-repo.ts"

function patchAt(oldStart: number, oldLines: number, newStart = 1, newLines = 1) {
  return {
    oldFileName: "a/file.txt", newFileName: "b/file.txt",
    hunks: [{ oldStart, oldLines, newStart, newLines, lines: ["-old", "+new"] }],
  }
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
})
