import type { GpioSample } from "@/emulator/types"

const PIN_LABELS = Array.from({ length: 48 }, (_, i) => `GPIO ${i}`)

function pinHigh(mask: bigint, pin: number) {
  return (mask >> BigInt(pin)) & 1n
}

type Props = {
  history: GpioSample[]
}

export function GpioTrace({ history }: Props) {
  const latest = history[history.length - 1]
  let mask = 0n
  if (latest?.maskHex) {
    try {
      mask = BigInt(`0x${latest.maskHex}`)
    } catch {
      mask = 0n
    }
  }

  const recent = history.slice(-80)

  return (
    <section className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">GPIO trace</h2>
        <span className="font-mono text-xs text-zinc-500">
          {latest ? `t=${latest.timeSec.toFixed(2)}s · in=0x${latest.maskHex}` : "waiting…"}
        </span>
      </div>
      <div className="mb-4 grid grid-cols-8 gap-1 sm:grid-cols-12">
        {PIN_LABELS.map((label, pin) => {
          const on = pinHigh(mask, pin) === 1n
          return (
            <div
              key={label}
              title={label}
              className={`rounded border px-1 py-2 text-center font-mono text-[10px] ${on ? "border-emerald-600/60 bg-emerald-950/50 text-emerald-300" : "border-zinc-800 bg-zinc-900 text-zinc-600"}`}
            >
              {pin}
            </div>
          )
        })}
      </div>
      <div className="h-28 overflow-auto rounded-lg border border-zinc-800 bg-[#0b0d10] p-2 font-mono text-[10px] text-zinc-400">
        {recent.length === 0 ? (
          <div className="text-zinc-600">Peripheral stats stream when firmware runs (esp32sim stat frames).</div>
        ) : (
          recent.map((s, i) => (
            <div key={`${s.atMs}-${i}`}>
              {s.timeSec.toFixed(3)}s gpio_in=0x{s.maskHex}
            </div>
          ))
        )}
      </div>
    </section>
  )
}