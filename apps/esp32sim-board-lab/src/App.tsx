import { useCallback, useEffect, useRef, useState } from "react"
import { BoardPanel } from "@/components/BoardPanel"
import { ControlBar } from "@/components/ControlBar"
import { GpioTrace } from "@/components/GpioTrace"
import { SerialTerminal } from "@/components/SerialTerminal"
import { Esp32SimClient } from "@/emulator/esp32-client"
import type { FirmwarePreset, GpioSample, RingLed, SerialLine, Telemetry } from "@/emulator/types"

const PANEL_TEXT: Record<string, string> = {
  "waveshare-c6-lcd147": "ST7789 172×320 · SPI2/GDMA · WS2812 on RMT · 802.15.4 energy scanner",
  none: "Bare ESP32-S3 module (UART only)",
  esp32c3: "ESP32-C3 RISC-V console",
}

export default function App() {
  const [presets, setPresets] = useState<FirmwarePreset[]>([])
  const [client, setClient] = useState<Esp32SimClient | null>(null)
  const [status, setStatus] = useState("Starting…")
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [activeManifest, setActiveManifest] = useState<string | null>(null)
  const [board, setBoard] = useState<string | null>(null)
  const [lines, setLines] = useState<SerialLine[]>([])
  const [gpioHistory, setGpioHistory] = useState<GpioSample[]>([])
  const [ringLeds, setRingLeds] = useState<RingLed[]>([])
  const [lcd, setLcd] = useState<ImageData | null>(null)
  const [lcdSize, setLcdSize] = useState<{ w: number; h: number } | null>(null)
  const [uploadBoard, setUploadBoard] = useState("none")
  const [telemetry, setTelemetry] = useState<Telemetry>({
    timeSec: 0,
    insns: 0,
    frames: 0,
    mips: 0,
    speed: null,
    resyncs: 0,
    cycles: 0,
  })

  const baseUrl = import.meta.env.BASE_URL

  useEffect(() => {
    const presetsUrl =
      typeof window !== "undefined"
        ? new URL("wasm/fw/presets.json", new URL(baseUrl, window.location.href)).href
        : "wasm/fw/presets.json"
    void fetch(presetsUrl)
      .then((r) => r.json())
      .then((data: FirmwarePreset[]) => setPresets(data))
  }, [baseUrl])

  const clientRef = useRef<Esp32SimClient | null>(null)

  useEffect(() => {
    if (clientRef.current) return
    const c = new Esp32SimClient(baseUrl)
    clientRef.current = c
    setClient(c)
    const unsub = c.subscribe((ev) => {
      switch (ev.type) {
        case "status":
          setStatus(ev.text)
          break
        case "running":
          setRunning(ev.running)
          break
        case "serial":
          setLines((prev) => [...prev.slice(-4000), ev.line])
          break
        case "telemetry":
          setTelemetry(ev.telemetry)
          break
        case "board":
          setBoard(ev.name)
          setLines([])
          setGpioHistory([])
          setRingLeds([])
          setLcd(null)
          setLcdSize(null)
          break
        case "frame":
          setLcd(ev.image)
          setLcdSize({ w: ev.w, h: ev.h })
          break
        case "ring":
          setRingLeds(ev.leds)
          break
        case "gpio":
          setGpioHistory((prev) => [...prev.slice(-200), ev.sample])
          break
        case "emu-log":
          setLines((prev) => [...prev.slice(-4000), { src: "emu", text: ev.text }])
          break
        default:
          break
      }
    })
    void c.reloadPreset("hello.json").then((ok) => {
      if (ok) setActiveManifest("hello.json")
    })
    return () => {
      unsub()
      if (clientRef.current === c) {
        c.destroy()
        clientRef.current = null
      }
    }
  }, [baseUrl])

  const panelLabel = board ? (PANEL_TEXT[board] ?? "Live panel driven by firmware") : "Boot a preset to begin"

  const loadPreset = useCallback(
    async (manifest: string) => {
      if (!client) return
      setLines([])
      setGpioHistory([])
      setRingLeds([])
      const ok = await client.reloadPreset(manifest)
      if (ok) setActiveManifest(manifest)
    },
    [client]
  )

  return (
    <div className="min-h-screen pb-8">
      <ControlBar
        presets={presets}
        activeManifest={activeManifest}
        status={status}
        running={running}
        telemetry={telemetry}
        speed={speed}
        onPreset={loadPreset}
        onPlay={() => client?.resume()}
        onPause={() => client?.pause()}
        onReset={() => void client?.reset()}
        onSpeed={(n) => {
          setSpeed(n)
          client?.setSpeed(n)
        }}
        uploadBoard={uploadBoard}
        onUploadBoard={setUploadBoard}
        onUpload={async (file) => {
          if (!client) return
          const buf = await file.arrayBuffer()
          setActiveManifest(null)
          setRingLeds([])
          await client.bootFromUserBin(uploadBoard, buf)
        }}
      />
      <main className="mx-auto grid max-w-[1600px] gap-4 px-4 pt-4 lg:grid-cols-2">
        <div className="space-y-4">
          <BoardPanel
            board={board}
            lcd={lcd}
            lcdSize={lcdSize}
            ringLeds={ringLeds}
            panelLabel={panelLabel}
            onTouch={(x, y, down) => client?.sendTouch(x, y, down)}
            onBootButton={(pin, down) => client?.sendButton(pin, down)}
          />
          <GpioTrace history={gpioHistory} />
        </div>
        <SerialTerminal lines={lines} onSend={(line) => client?.sendSerial(line)} />
      </main>
    </div>
  )
}