import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "bun:test"

type HostMessage = {
  origin: string
  source: object | null
  data: unknown
}

class RecordingTransfer {
  files: File[] = []
  items = {
    add: (file: File) => {
      this.files.push(file)
    },
  }
}

class RecordingDragEvent {
  type: string
  bubbles: boolean
  cancelable: boolean
  dataTransfer: RecordingTransfer

  constructor(
    type: string,
    init: { bubbles?: boolean; cancelable?: boolean; dataTransfer: RecordingTransfer },
  ) {
    this.type = type
    this.bubbles = init.bubbles ?? false
    this.cancelable = init.cancelable ?? false
    this.dataTransfer = init.dataTransfer
  }
}

const scriptPath = join(dirname(fileURLToPath(import.meta.url)), "../../public/app/lab-host.js")
const script = readFileSync(scriptPath, "utf8")

function loadHost() {
  const parent = { id: "parent" }
  const drops: RecordingDragEvent[] = []
  const listeners: Array<(event: HostMessage) => void> = []
  const fakeWindow = {
    location: { origin: "https://lab.example" },
    parent,
    addEventListener(_type: string, listener: (event: HostMessage) => void) {
      listeners.push(listener)
    },
    dispatchEvent(event: RecordingDragEvent) {
      drops.push(event)
      return true
    },
  }
  const install = new Function("window", "DataTransfer", "DragEvent", script)
  install(fakeWindow, RecordingTransfer, RecordingDragEvent)
  if (listeners.length !== 1) throw new Error(`expected one message listener, got ${listeners.length}`)
  return {
    parent,
    origin: fakeWindow.location.origin,
    drops,
    deliver: listeners[0]!,
  }
}

function deliver(
  host: ReturnType<typeof loadHost>,
  overrides: Partial<HostMessage> & { data?: unknown },
) {
  host.deliver({
    origin: host.origin,
    source: host.parent,
    data: { type: "openvector-lab-load", files: [new File(["pixels"], "mark.png", { type: "image/png" })] },
    ...overrides,
  })
}

describe("openvector lab-host message gate", () => {
  test("a same-origin parent load drops the posted files", () => {
    const host = loadHost()
    const files = [
      new File(["a"], "a.png", { type: "image/png" }),
      new File(["b"], "b.png", { type: "image/png" }),
    ]
    deliver(host, { data: { type: "openvector-lab-load", files } })
    expect(host.drops).toHaveLength(1)
    const drop = host.drops[0]!
    expect(drop.type).toBe("drop")
    expect(drop.bubbles).toBe(true)
    expect(drop.cancelable).toBe(true)
    expect(drop.dataTransfer.files.map((file) => file.name)).toEqual(["a.png", "b.png"])
  })

  test("a foreign origin does not drop, even from the parent", () => {
    const host = loadHost()
    deliver(host, { origin: "https://evil.example" })
    expect(host.drops).toEqual([])
  })

  test("a same-origin message from another window does not drop", () => {
    const host = loadHost()
    deliver(host, { source: { id: "sibling" } })
    deliver(host, { source: null })
    expect(host.drops).toEqual([])
  })

  test("wrong type or empty files do not drop", () => {
    const host = loadHost()
    deliver(host, { data: { type: "openvector-lab-other", files: [new File(["a"], "a.png")] } })
    deliver(host, { data: { type: "openvector-lab-load", files: [] } })
    deliver(host, { data: null })
    deliver(host, { data: "openvector-lab-load" })
    expect(host.drops).toEqual([])
  })
})
