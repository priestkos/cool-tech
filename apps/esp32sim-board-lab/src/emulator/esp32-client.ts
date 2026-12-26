import type { FirmwareManifest, GpioSample, RingLed, SerialLine, Telemetry } from "./types"

const KINDS: Record<string, number> = {
  rom: 0,
  bootloader: 1,
  ptable: 2,
  app: 3,
  elf: 4,
  flash: 5,
  script: 6,
  picture: 7,
}

const ROM_BY_BOARD: Record<string, string> = {
  esp32c3: "esp32c3_rev3_rom.elf",
  esp32c6: "esp32c6_rev0_rom.elf",
  "waveshare-c6-lcd147": "esp32c6_rev0_rom.elf",
  esp32p4: "esp32p4_rev0_rom.elf",
  "esp32p4-rev3": "esp32p4_rev300_rom.elf",
  esp32: "esp32_rev300_rom.elf",
  "ttgo-tdisplay": "esp32_rev300_rom.elf",
  cyd: "esp32_rev300_rom.elf",
  "ulanzi-tc001": "esp32_rev300_rom.elf",
  esp32s31: "esp32s31_rev0_rom.elf",
  mosaico: "esp32s31_rev0_rom.elf",
}

export type EmulatorListener = (event: EmulatorEvent) => void

export type EmulatorEvent =
  | { type: "status"; text: string }
  | { type: "serial"; line: SerialLine }
  | { type: "telemetry"; telemetry: Telemetry }
  | { type: "board"; name: string; chip?: string }
  | { type: "frame"; image: ImageData; w: number; h: number }
  | { type: "ring"; leds: RingLed[] }
  | { type: "gpio"; sample: GpioSample }
  | { type: "running"; running: boolean }
  | { type: "emu-log"; text: string }

type WorkerOut =
  | { ready?: boolean }
  | { text?: string }
  | { bin?: ArrayBuffer; ack?: boolean }
  | { log?: string }
  | { pace?: { mips: number; speed: number | null; resyncs: number } }
  | { created?: boolean; bootId?: number }
  | { loaded?: string | number; ok?: boolean; bootId?: number }
  | { started?: boolean; error?: string; bootId?: number }
  | { stopped?: number }
  | { paused?: boolean }
  | { resumed?: boolean }

function stubSpec(spec: string, symbols: Record<string, string> = {}) {
  const split = spec.indexOf("=")
  const name = split < 0 ? spec : spec.slice(0, split)
  return (symbols[name] || name) + (split < 0 ? "" : spec.slice(split))
}

function editLine(s: string) {
  let out = ""
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]
    if (ch === "\x08") out = out.slice(0, -1)
    else if (ch === "\r") {
      if (i === s.length - 1) return out + "\r"
      out = ""
    } else out += ch
  }
  return out
}

function frameToImage(buf: ArrayBuffer) {
  const dv = new DataView(buf)
  const w = dv.getUint16(1, true)
  const h = dv.getUint16(3, true)
  const image = new ImageData(w, h)
  const d = image.data
  for (let i = 0; i < w * h; i++) {
    const p = dv.getUint16(5 + i * 2, true)
    d[i * 4] = ((p >> 11) & 0x1f) * 255/31
    d[i * 4 + 1] = ((p >> 5) & 0x3f) * 255/63
    d[i * 4 + 2] = (p & 0x1f) * 255/31
    d[i * 4 + 3] = 255
  }
  return { image, w, h }
}

function resolvePublicBase(baseUrl: string) {
  if (typeof window === "undefined") return baseUrl
  return new URL(baseUrl, window.location.href).href
}

export class Esp32SimClient {
  private baseUrl: string
  private worker: Worker
  private listeners = new Set<EmulatorListener>()
  private ready = false
  private queue: [object, Transferable[]][] = []
  private pending = new Map<string, { resolve: (v: boolean) => void; bootId: number }>()
  private serialBuf: Record<string, string> = {}
  private lastManifestFile: string | null = null
  private uploadSession: { board: string; app: ArrayBuffer; flashMb: number; psramMb: number } | null =
    null
  private bootGen = 0
  private bootChain: Promise<void> = Promise.resolve()
  private telemetry: Telemetry = {
    timeSec: 0,
    insns: 0,
    frames: 0,
    mips: 0,
    speed: null,
    resyncs: 0,
    cycles: 0,
  }

  constructor(baseUrl: string) {
    this.baseUrl = resolvePublicBase(baseUrl)
    const root = this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`
    const url = new URL("wasm/worker.js", root)
    this.worker = new Worker(url, { type: "module" })
    this.worker.onmessage = (ev) => this.onWorker(ev.data as WorkerOut)
    void this.initWasm()
  }

  private fwUrl(path: string) {
    const root = this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`
    return new URL(path, root).toString()
  }

  subscribe(fn: EmulatorListener) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private emit(event: EmulatorEvent) {
    for (const fn of this.listeners) fn(event)
  }

  private post(msg: object, transfer: Transferable[] = []) {
    this.queue.push([msg, transfer])
    this.flush()
  }

  private flush() {
    while (this.ready && this.queue.length) {
      const [msg, transfer] = this.queue.shift()!
      this.worker.postMessage(msg, transfer)
    }
  }

  private clearPendingWaiters() {
    for (const entry of this.pending.values()) entry.resolve(false)
    this.pending.clear()
  }

  private acceptWorkerReply(m: { bootId?: number }, entry: { bootId: number }) {
    return m.bootId === undefined || m.bootId === entry.bootId
  }

  private ask(key: string, msg: object, transfer: Transferable[] = [], bootId: number) {
    return new Promise<boolean>((res) => {
      this.pending.set(key, { resolve: res, bootId })
      this.post({ ...msg, bootId }, transfer)
    })
  }

  private runBoot(task: () => Promise<void>): Promise<boolean> {
    const gen = ++this.bootGen
    this.clearPendingWaiters()
    const bootPromise = this.bootChain.then(async (): Promise<boolean> => {
      if (gen !== this.bootGen) return false
      try {
        await task()
        return gen === this.bootGen
      } catch (err: unknown) {
        if (gen !== this.bootGen) return false
        const msg = err instanceof Error ? err.message : String(err)
        this.emit({ type: "status", text: `Boot error: ${msg}` })
        this.emit({ type: "running", running: false })
        return false
      }
    })
    this.bootChain = bootPromise.then(() => undefined, () => undefined)
    return bootPromise
  }

  private async initWasm() {
    this.emit({ type: "status", text: "Loading esp32sim WASM…" })
    const wasmUrl = this.fwUrl("wasm/esp32sim.wasm")
    const res = await fetch(wasmUrl)
    if (!res.ok) throw new Error(`wasm load failed: ${res.status}`)
    const buf = await res.arrayBuffer()
    this.worker.postMessage({ op: "init", wasm: buf, frameAck: true }, [buf])
  }

  private onWorker(m: WorkerOut) {
    if ("ready" in m && m.ready) {
      this.ready = true
      this.emit({ type: "status", text: "WASM ready — pick firmware" })
      this.flush()
      return
    }
    if ("text" in m && m.text !== undefined) {
      this.handleText(m.text)
      return
    }
    if ("bin" in m && m.bin) {
      const buf = m.bin
      const kind = new Uint8Array(buf)[0]
      if (kind === 1) {
        const { image, w, h } = frameToImage(buf)
        this.telemetry.frames += 1
        this.emit({ type: "frame", image, w, h })
      }
      if (m.ack) this.worker.postMessage({ op: "frame-ack" })
      return
    }
    if ("log" in m && m.log) {
      this.emit({ type: "emu-log", text: m.log })
      return
    }
    if ("pace" in m && m.pace) {
      this.telemetry = {
        ...this.telemetry,
        mips: m.pace.mips,
        speed: m.pace.speed ?? null,
        resyncs: m.pace.resyncs,
      }
      this.emit({ type: "telemetry", telemetry: { ...this.telemetry } })
      return
    }
    if ("created" in m && m.created !== undefined) {
      const entry = this.pending.get("created")
      if (!entry || !this.acceptWorkerReply(m, entry)) return
      this.pending.delete("created")
      entry.resolve(!!m.created)
      return
    }
    if ("loaded" in m && m.loaded !== undefined) {
      const key = typeof m.loaded === "string" && m.loaded.startsWith("at") ? `loadat${m.loaded.slice(2)}` : `load${m.loaded}`
      const entry = this.pending.get(key)
      if (!entry || !this.acceptWorkerReply(m, entry)) return
      this.pending.delete(key)
      entry.resolve(!!m.ok)
      return
    }
    if ("started" in m && m.started !== undefined) {
      const entry = this.pending.get("started")
      if (entry && this.acceptWorkerReply(m, entry)) {
        this.pending.delete("started")
        entry.resolve(!!m.started)
      }
      const running = !!m.started
      this.emit({ type: "running", running })
      this.emit({
        type: "status",
        text: running ? "Running in WebAssembly" : `Boot failed: ${"error" in m && m.error ? m.error : "see console"}`,
      })
      return
    }
    if ("stopped" in m && m.stopped !== undefined) {
      this.emit({ type: "running", running: false })
      this.emit({ type: "status", text: `Stopped (code ${m.stopped})` })
    }
    if ("paused" in m) {
      if (m.paused) {
        this.emit({ type: "running", running: false })
        this.emit({ type: "status", text: "Paused" })
      }
      return
    }
    if ("resumed" in m) {
      if (m.resumed) {
        this.emit({ type: "running", running: true })
        this.emit({ type: "status", text: "Running" })
      }
      return
    }
  }

  private handleText(raw: string) {
    let msg: Record<string, unknown>
    try {
      msg = JSON.parse(raw) as Record<string, unknown>
    } catch {
      return
    }
  const t = msg.t as string | undefined
    if (t === "serial" && typeof msg.data === "string") {
      const src = String(msg.src ?? "uart0")
      this.pushSerial(src, msg.data)
      return
    }
    if (t === "emu" && typeof msg.msg === "string") {
      this.pushSerial("usb", `${msg.msg}\n`)
      return
    }
    if (t === "board" && typeof msg.name === "string") {
      this.emit({ type: "board", name: msg.name, chip: typeof msg.chip === "string" ? msg.chip : undefined })
      return
    }
    if (t === "ring" && Array.isArray(msg.leds)) {
      this.emit({ type: "ring", leds: msg.leds as RingLed[] })
      return
    }
    if (t === "stat") {
      const timeSec = typeof msg.time === "number" ? msg.time : 0
      const insns = typeof msg.insns === "number" ? msg.insns : 0
      const frames = typeof msg.frames === "number" ? msg.frames : this.telemetry.frames
      const speed = msg.speed === null || msg.speed === undefined ? null : Number(msg.speed)
      const resyncs = typeof msg.resyncs === "number" ? msg.resyncs : 0
      this.telemetry = { ...this.telemetry, timeSec, insns, frames, speed, resyncs }
      this.emit({ type: "telemetry", telemetry: { ...this.telemetry } })
      if (typeof msg.gpio_in === "string") {
        this.emit({
          type: "gpio",
          sample: { atMs: performance.now(), timeSec, maskHex: msg.gpio_in },
        })
      }
    }
  }

  private pushSerial(src: string, data: string) {
    const cleaned = ((this.serialBuf[src] || "") + data).replace(/\x1b\[[0-9;?]*[A-Za-z]|\x1b[()][A-Z0-9]|\x1b[=>]/g, "")
    const parts = cleaned.split("\n")
    this.serialBuf[src] = editLine(parts.pop() ?? "")
    for (const p of parts) {
      const line = { src, text: p.replace(/\r$/, "") }
      this.emit({ type: "serial", line })
    }
  }

  async loadManifest(manifestUrl: string, manifestFile?: string) {
    return this.runBoot(async () => {
      const base = manifestUrl.replace(/[^/]+$/, "")
      const manRes = await fetch(manifestUrl, { cache: "no-cache" })
      if (!manRes.ok) throw new Error(`manifest ${manRes.status}`)
      const manifest = (await manRes.json()) as FirmwareManifest
      if (manifestFile) this.lastManifestFile = manifestFile
      else {
        const name = manifestUrl.split("/").pop()
        if (name) this.lastManifestFile = name
      }
      this.emit({ type: "status", text: "Loading firmware images…" })
      const files: [string, ArrayBuffer, number?][] = []
      for (const [kind, url] of Object.entries(manifest.files)) {
        const r = await fetch(`${base}${url}`, { cache: "no-cache" })
        if (!r.ok) throw new Error(`${url}: ${r.status}`)
        files.push([kind, await r.arrayBuffer()])
      }
      for (const [off, url] of Object.entries(manifest.flash_at ?? {})) {
        const r = await fetch(`${base}${url}`, { cache: "no-cache" })
        if (!r.ok) throw new Error(`${url}: ${r.status}`)
        files.push(["flash", await r.arrayBuffer(), parseInt(off, 16)])
      }
      await this.boot(manifest, files)
      this.uploadSession = null
    })
  }

  async bootFromUserBin(board: string, app: ArrayBuffer, extras: Partial<FirmwareManifest> = {}) {
    const flashMb = extras.flash_mb ?? (board === "esp32c3" || board.includes("c6") ? 4 : 8)
    const psramMb = extras.psram_mb ?? (board === "none" ? 2 : 0)
    this.lastManifestFile = null
    const copy = app.slice(0)
    return this.runBoot(async () => {
      this.uploadSession = { board, app: copy, flashMb, psramMb }
      const manifest: FirmwareManifest = {
        board,
        flash_mb: flashMb,
        psram_mb: psramMb,
        app_direct: true,
        files: { app: "upload.bin" },
        ...extras,
      }
      await this.boot(manifest, [["app", copy]])
    })
  }

  private async boot(manifest: FirmwareManifest, files: [string, ArrayBuffer, number?][]) {
    const bootId = this.bootGen
    this.stop()
    const board = manifest.board
    if (!files.some(([k]) => k === "rom") && !manifest.app_direct) {
      const rom = ROM_BY_BOARD[board] ?? "esp32s3_rev0_rom.elf"
      const r = await fetch(this.fwUrl(`wasm/fw/${rom}`))
      if (r.ok) files.unshift(["rom", await r.arrayBuffer()])
    }
    const ok = await this.ask(
      "created",
      {
        op: "create",
        board,
        flash_mb: manifest.flash_mb ?? 8,
        psram_mb: manifest.psram_mb ?? 0,
        jit: true,
        experiments: [],
      },
      [],
      bootId
    )
    if (!ok) throw new Error("Could not create emulator")
    for (const [kind, data, at] of files) {
      const k = KINDS[kind]
      if (k === undefined) continue
      const key = at !== undefined ? `loadat${at}` : `load${k}`
      const copy = data.slice(0)
      const loaded = await this.ask(
        key,
        at !== undefined ? { op: "load", at, data: copy } : { op: "load", kind: k, data: copy },
        [copy],
        bootId
      )
      if (!loaded) throw new Error(`Failed to load ${kind}`)
    }
    for (const st of manifest.stubs ?? []) {
      this.post({ op: "stub", spec: stubSpec(st, manifest.symbols) })
    }
    if (manifest.wifi) this.post({ op: "wifi", spec: manifest.wifi })
    const started = await this.ask(
      "started",
      { op: "start", appDirect: !!manifest.app_direct },
      [],
      bootId
    )
    if (!started) throw new Error("Firmware failed to start")
  }

  pause() {
    this.post({ op: "pause" })
  }

  resume() {
    this.post({ op: "resume" })
  }

  stop() {
    this.post({ op: "stop" })
  }

  setSpeed(factor: number) {
    this.post({ op: "set-speed", factor })
  }

  async reset() {
    this.stop()
    if (this.uploadSession) {
      const { board, app, flashMb, psramMb } = this.uploadSession
      await this.bootFromUserBin(board, app, { flash_mb: flashMb, psram_mb: psramMb })
      return
    }
    if (!this.lastManifestFile) return
    const file = this.lastManifestFile
    await this.loadManifest(this.fwUrl(`wasm/fw/${file}`), file)
  }

  async reloadPreset(manifestFile: string) {
    const savedUpload = this.uploadSession
    this.stop()
    const ok = await this.loadManifest(this.fwUrl(`wasm/fw/${manifestFile}`), manifestFile)
    if (!ok) this.uploadSession = savedUpload
    return ok
  }

  sendSerial(line: string, src = "uart0") {
    this.post({ op: "text", data: JSON.stringify({ t: "serial", line, src }) })
  }

  sendButton(pin: number, pressed: boolean) {
    this.post({ op: "text", data: JSON.stringify({ t: "btn", pin, v: pressed ? 1 : 0 }) })
  }

  sendTouch(x: number, y: number, down: boolean) {
    this.post({ op: "text", data: JSON.stringify({ t: "touch", x, y, down: down ? 1 : 0 }) })
  }

  destroy() {
    this.worker.terminate()
  }
}