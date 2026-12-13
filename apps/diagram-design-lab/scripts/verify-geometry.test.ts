import { spawnSync } from "node:child_process"
import path from "node:path"
import { describe, expect, test } from "bun:test"

const root = path.join(import.meta.dir, "..")
const script = path.join(
  root,
  "vendor/diagram-design/skills/diagram-design/scripts/verify_geometry.py",
)
const sample = path.join(
  root,
  "vendor/diagram-design/skills/diagram-design/assets/example-architecture.html",
)

describe("upstream verify_geometry.py", () => {
  test("passes on shipped architecture example", () => {
    const proc = spawnSync("python3", [script, sample], { encoding: "utf8" })
    expect(proc.status).toBe(0)
  })
})