import {
  createMarkdown,
  drawLines,
  easeOut,
  fill,
  type Frame,
  type Line,
  matchesShortcut,
  runApp,
  ScrollArea,
  type Span,
  type Theme,
  text,
} from "tui"
import {
  chunkAssistantMarkdown,
  MOCK_ASSISTANT_ANSWER,
  settlePartialMarkdown,
  streamTokenIndex,
} from "../lib/stream-chunks.ts"

const BG = "#0a0a0a"
const FG = "#ededed"
const TERT = "#6b6b6b"
const THUMB = "#2a2a2a"

const theme: Theme = {
  primary: { fg: "#ffffff", bg: BG, bold: true },
  success: { fg: "#3ecf8e", bg: BG },
  destructive: { fg: "#ff6166", bg: BG },
  muted: { fg: TERT, bg: BG },
  highlight: { fg: BG, bg: FG },
  selected: { fg: FG, bg: BG, bold: true },
  code: { fg: "#d6d6d6", bg: "#1c1c1c" },
  link: { fg: FG, bg: BG, underline: true },
  heading: { fg: "#ffffff", bg: BG, bold: true },
  border: { fg: THUMB, bg: BG },
  match: { fg: BG, bg: FG },
}

const TOKENS = chunkAssistantMarkdown(MOCK_ASSISTANT_ANSWER)
const THINK_MS = 400
const STREAM_MS = 2400
const AUTO_QUESTION = "How does the ridgeline demo work?"
const AUTO_START_MS = 600

interface Bubble {
  from: "you" | "assistant"
  body: string
}

const bubbles: Bubble[] = []

const session = {
  now: 0,
  askedAt: -1,
  autoFired: false,
}

let markdown: ReturnType<typeof createMarkdown> | null = null

function askQuestion(body: string, at: number): void {
  if (session.askedAt >= 0 && at < session.askedAt + THINK_MS + STREAM_MS) {
    return
  }
  if (session.askedAt >= 0) {
    bubbles.push({ from: "assistant", body: MOCK_ASSISTANT_ANSWER })
  }
  bubbles.push({ from: "you", body })
  session.askedAt = at
}

function streamingBody(at: number): string | null {
  if (session.askedAt < 0) {
    return null
  }
  const since = at - session.askedAt
  if (since < THINK_MS) {
    return null
  }
  const index = streamTokenIndex(since - THINK_MS, TOKENS.length, STREAM_MS)
  if (index >= TOKENS.length) {
    return null
  }
  return settlePartialMarkdown(TOKENS.slice(0, index).join(""))
}

function fadeSpan(frame: Frame, span: Span, born: number, now: number): Span {
  const age = now - born
  if (age >= 220) {
    return span
  }
  const t = easeOut(age / 220)
  const dim = Math.round(237 - 90 * (1 - t))
  const fg = `#${dim.toString(16).padStart(2, "0").repeat(3)}` as `#${string}`
  return { ...span, style: frame.styles.style({ fg, bg: BG }) }
}

function transcriptLines(frame: Frame, width: number): Line[] {
  markdown ??= createMarkdown(frame.styles, theme)
  const md = markdown
  const lines: Line[] = []
  const youStyle = frame.styles.style({ fg: "#3291ff", bg: BG, bold: true })
  const botStyle = frame.styles.style({ fg: "#3ecf8e", bg: BG, bold: true })

  for (const bubble of bubbles) {
    lines.push([
      {
        text: bubble.from === "you" ? "You" : "Assistant",
        style: bubble.from === "you" ? youStyle : botStyle,
      },
    ])
    lines.push(...md.lines(bubble.body, width), [])
  }

  const stream = streamingBody(frame.time)
  if (stream !== null) {
    lines.push([{ text: "Assistant", style: botStyle }])
    const partial = md.lines(stream, width)
    for (const line of partial) {
      lines.push(line.map((span) => fadeSpan(frame, span, session.askedAt, frame.time)))
    }
    lines.push([])
  } else if (session.askedAt >= 0 && frame.time - session.askedAt < THINK_MS) {
    lines.push([{ text: "Assistant", style: botStyle }])
    const dots = ".".repeat(1 + Math.floor((frame.time / 280) % 3))
    lines.push([
      { text: `Thinking${dots}`, style: frame.styles.style({ fg: TERT, bg: BG }) },
    ], [])
  }

  return lines
}

function view(frame: Frame): void {
  session.now = frame.time
  frame.animate()
  if (!session.autoFired && frame.time >= AUTO_START_MS) {
    session.autoFired = true
    askQuestion(AUTO_QUESTION, frame.time)
  }

  const { columns, rows } = frame.rect
  fill(frame.cells, frame.rect, frame.styles.style({ bg: BG }))
  text(frame, 1, 0, "Markdown chat stream (mock)", frame.styles.style({ fg: TERT, bg: BG }))

  const pane = { x: 1, y: 2, columns: columns - 2, rows: rows - 4 }
  const lines = transcriptLines(frame, pane.columns - 1)

  ScrollArea.Root(
    frame,
    {
      id: "transcript",
      label: "Transcript",
      total: lines.length,
      stickToEnd: true,
    },
    (area) =>
      ScrollArea.Viewport(area, pane, (viewport) =>
        drawLines(frame, viewport.rect, lines, viewport.api.offset()),
      ),
  )

  text(
    frame,
    1,
    rows - 1,
    "Space re-asks · q quits · tokens streamed locally",
    frame.styles.style({ fg: TERT, bg: BG }),
  )
}

const app = runApp({
  fps: 30,
  theme,
  view,
  keys: (key) => {
    if (matchesShortcut(key, " ")) {
      askQuestion("Show me the picker MCP tools.", session.now)
      app.redraw()
      return true
    }
    if (matchesShortcut(key, "q") || matchesShortcut(key, "ctrl+c")) {
      process.exit(0)
    }
    return false
  },
})