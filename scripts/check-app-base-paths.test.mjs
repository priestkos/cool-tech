import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { checkAppBasePaths } from "./check-app-base-paths.mjs"

describe("check-app-base-paths", () => {
  it("finds no root-absolute public paths in bundled app sources", () => {
    const violations = checkAppBasePaths()
    assert.deepEqual(
      violations,
      [],
      violations.map((v) => `${v.slug} ${v.file}:${v.line} ${v.pathname}`).join("\n") ||
        "expected no violations",
    )
  })
})