import { describe, expect, test } from "bun:test"
import { createAgent } from "tui/agent"
import { createTestApp, Input, Listbox, type Frame, split } from "tui"
import { filterPickerItems, PICKER_CATALOG } from "../src/lib/picker-state.ts"

const state = { query: "", file: "" }

function miniView(frame: Frame): void {
  const [top, rest] = split(frame.rect, "rows", [1, -1])
  Input.Root(
    frame,
    {
      id: "search",
      label: "Search",
      value: state.query,
      onValueChange: (value) => {
        state.query = value
      },
    },
    (root) => Input.Field(root, top),
  )
  Listbox.Root(
    frame,
    {
      id: "files",
      label: "Files",
      items: filterPickerItems(PICKER_CATALOG.slice(0, 4), state.query),
      value: state.file,
      onValueChange: (value) => {
        state.file = value
      },
    },
    (root) => Listbox.Content(root, rest),
  )
}

describe("picker createTestApp", () => {
  test("filter input narrows visible items", () => {
    state.query = ""
    state.file = ""
    const app = createTestApp({ columns: 40, rows: 6, view: miniView })
    app.type("an")
    app.settle()
    expect(app.screen().join("\n").toLowerCase()).toContain("banana")
  })

  test("agent act can select a row", () => {
    state.query = "ban"
    state.file = ""
    const app = createTestApp({ columns: 40, rows: 6, view: miniView })
    app.settle()
    const agent = createAgent(app)
    const result = agent.act({
      steps: [{ ref: "files", action: "select", args: ["Banana"] }],
    })
    expect(state.file).toBe("Banana")
    expect(result.snapshot.screen.join("\n").toLowerCase()).toContain("banana")
  })
})