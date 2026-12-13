import { agentServer } from "tui/agent"
import {
  center,
  Dialog,
  type Frame,
  type Rect,
  Input,
  Listbox,
  matchesShortcut,
  runApp,
  ScrollArea,
  split,
  Tabs,
  text,
} from "tui"
import { filterPickerItems, PICKER_CATALOG } from "../lib/picker-state.ts"

const state = {
  query: "",
  fruits: [...PICKER_CATALOG] as string[],
  picked: [] as string[],
  adding: false,
  draft: "",
}

function fruitsPanel(frame: Frame, body: Rect): void {
  const [left, right] = split(body, "columns", [-1, -1], 1)
  const [search, results] = split(left, "rows", [1, -1])

  Input.Root(
    frame,
    {
      id: "search",
      label: "Filter",
      value: state.query,
      placeholder: "Filter endpoints…",
      onValueChange: (value) => {
        state.query = value
      },
    },
    (root) => Input.Field(root, search),
  )

  const items = filterPickerItems(state.fruits, state.query)
  Listbox.Root(
    frame,
    {
      id: "fruits",
      label: "Fruit",
      items,
      onValueChange: (value) => {
        state.picked.push(`Picked ${value}`)
        app.redraw()
      },
    },
    (root) => Listbox.Content(root, results),
  )

  ScrollArea.Root(frame, { id: "log", lines: state.picked }, (root) =>
    ScrollArea.Viewport(root, right),
  )
}

function view(frame: Frame): void {
  const [header, body, footer] = split(frame.rect, "rows", [1, -1, 1])
  Tabs.Root(
    frame,
    {
      id: "tabs",
      label: "View",
      items: [
        { value: "all", label: "All" },
        { value: "picked", label: "Picked" },
      ],
    },
    (tabs) => {
      Tabs.List(tabs, header)
      if (tabs.api.value() === "picked") {
        ScrollArea.Root(
          frame,
          { id: "log", label: "Picked", lines: state.picked, stickToEnd: true },
          (root) => ScrollArea.Viewport(root, body),
        )
      } else {
        fruitsPanel(frame, body)
      }
    },
  )
  text(
    frame,
    1,
    footer.y,
    "tab · ←→ switch · enter pick · ctrl+o add · run `npm run mcp:demo` with this app open",
    frame.theme.muted,
  )

  Dialog.Root(
    frame,
    {
      id: "add",
      open: state.adding,
      title: "Add a fruit",
      onOpenChange: (open) => {
        state.adding = open
      },
    },
    (root) =>
      Dialog.Content(root, center(frame.rect, 30, 3), (content) =>
        Input.Root(
          frame,
          {
            id: "draft",
            value: state.draft,
            onValueChange: (value) => {
              state.draft = value
            },
            onSubmit: (value) => {
              if (value.trim()) {
                state.fruits.push(value.trim())
              }
              state.draft = ""
              state.adding = false
            },
          },
          (field) => Input.Field(field, content.rect),
        ),
      ),
  )
}

const app = runApp({
  view,
  mouse: true,
  agent: agentServer({ name: "tui-terminal-lab-picker", allow: () => true }),
  keys: (key) => {
    if (matchesShortcut(key, "ctrl+o")) {
      state.adding = true
      return true
    }
    return false
  },
})