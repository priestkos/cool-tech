#!/usr/bin/env node
/**
 * Renders static frames from createTestApp smokes and writes ANSI text under docs/captures/.
 */
import { spawnSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const node =
  process.env.TUI_TERMINAL_LAB_NODE ??
  "/home/ubuntu/.nvm/versions/node/v24.23.0/bin/node"
const outDir = join(root, "docs/captures")
mkdirSync(outDir, { recursive: true })

const runner = `
import { createTestApp, Listbox, type Frame, text } from "tui"
import { filterPickerItems, PICKER_CATALOG } from "./src/lib/picker-state.ts"

let pick = ""
function view(frame) {
  text(frame, 0, 0, "tui Terminal Lab · picker", frame.theme.primary)
  Listbox.Root(frame, { id: "demo", items: filterPickerItems(PICKER_CATALOG, "ap"), value: pick, onValueChange: v => pick = v }, root => Listbox.Content(root, { x: 0, y: 2, columns: frame.rect.columns, rows: frame.rect.rows - 3 }))
}
const app = createTestApp({ columns: 72, rows: 24, view })
app.settle()
console.log(app.screen().join("\\n"))
`

const result = spawnSync(node, ["--input-type=module", "-e", runner], {
  cwd: root,
  encoding: "utf8",
})
if (result.status !== 0) {
  console.error(result.stderr)
  process.exit(result.status ?? 1)
}
writeFileSync(join(outDir, "picker-frame.txt"), result.stdout)
console.log(`wrote ${join(outDir, "picker-frame.txt")}`)