import { Button } from "@/components/ui/button"
import type { FirmwarePreset, Telemetry } from "@/emulator/types"

type Props = {
  presets: FirmwarePreset[]
  activeManifest: string | null
  status: string
  running: boolean
  telemetry: Telemetry
  speed: number
  onPreset: (manifest: string) => void
  onPlay: () => void
  onPause: () => void
  onReset: () => void
  onSpeed: (n: number) => void
  uploadBoard: string
  onUploadBoard: (board: string) => void
  onUpload: (file: File) => void
}

const UPLOAD_TARGETS = [
  { id: "none", label: "S3 bare" },
  { id: "esp32c3", label: "ESP32-C3" },
  { id: "waveshare-c6-lcd147", label: "C6 LCD" },
] as const

export function ControlBar({
  presets,
  activeManifest,
  status,
  running,
  telemetry,
  speed,
  onPreset,
  onPlay,
  onPause,
  onReset,
  onSpeed,
  uploadBoard,
  onUploadBoard,
  onUpload,
}: Props) {
  return (
    <header className="border-b border-zinc-800 bg-zinc-950/80 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight">esp32sim Board Lab</h1>
          <p className="text-xs text-zinc-500">Real esp32sim v0.4.0 WASM · MIT upstream</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {presets.map((p) => (
            <Button
              key={p.id}
              size="sm"
              variant={activeManifest === p.manifest ? "default" : "secondary"}
              onClick={() => onPreset(p.manifest)}
              title={p.note}
            >
              {p.title}
            </Button>
          ))}
          <select
            value={uploadBoard}
            onChange={(e) => onUploadBoard(e.target.value)}
            className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-xs text-zinc-100"
            aria-label="Upload target board"
          >
            {UPLOAD_TARGETS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
          <label className="inline-flex cursor-pointer items-center rounded-md border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700">
            Upload .bin
            <input
              type="file"
              accept=".bin,application/octet-stream"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) onUpload(f)
                e.target.value = ""
              }}
            />
          </label>
        </div>
      </div>
      <div className="mx-auto mt-3 flex max-w-[1600px] flex-wrap items-center gap-2 text-xs text-zinc-400">
        <span className="rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 font-mono">{status}</span>
        <Button size="sm" variant="secondary" onClick={running ? onPause : onPlay}>
          {running ? "Pause" : "Play"}
        </Button>
        <Button size="sm" variant="secondary" onClick={onReset}>
          Reset
        </Button>
        <label className="flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1">
          Speed {speed.toFixed(1)}×
          <input
            type="range"
            min={0.25}
            max={2}
            step={0.25}
            value={speed}
            onChange={(e) => onSpeed(Number(e.target.value))}
            className="accent-sky-500"
          />
        </label>
        <span className="font-mono">
          t={telemetry.timeSec.toFixed(2)}s · {(telemetry.insns / 1e6).toFixed(2)}M insns · {telemetry.mips.toFixed(1)} MIPS
          {telemetry.speed != null ? ` · ${Math.round(telemetry.speed * 100)}% RT` : ""}
        </span>
      </div>
    </header>
  )
}