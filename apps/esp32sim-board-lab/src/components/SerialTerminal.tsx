import { useEffect, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import type { SerialLine } from "@/emulator/types"

type Props = {
  lines: SerialLine[]
  onSend: (line: string) => void
}

export function SerialTerminal({ lines, onSend }: Props) {
  const [filter, setFilter] = useState("")
  const [draft, setDraft] = useState("")
  const boxRef = useRef<HTMLPreElement>(null)

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase()
    if (!q) return lines
    return lines.filter((l) => l.text.toLowerCase().includes(q) || l.src.toLowerCase().includes(q))
  }, [lines, filter])

  useEffect(() => {
    const el = boxRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [visible.length])

  return (
    <section className="flex min-h-[360px] flex-col rounded-xl border border-zinc-800 bg-zinc-950">
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 px-3 py-2">
        <h2 className="text-sm font-semibold">UART serial</h2>
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter output"
          className="ml-auto min-w-[140px] flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs font-mono text-zinc-200"
        />
        <Button size="sm" variant="ghost" onClick={() => setFilter("")}>
          Clear filter
        </Button>
      </div>
      <pre
        ref={boxRef}
        className="m-0 flex-1 overflow-auto bg-[#0b0d10] p-3 font-mono text-[11px] leading-relaxed text-zinc-200"
      >
        {visible.map((l, i) => (
          <div key={`${i}-${l.src}-${l.text.slice(0, 24)}`}>
            <span className="text-emerald-400/80">[{l.src}]</span> {l.text}
          </div>
        ))}
      </pre>
      <form
        className="flex gap-2 border-t border-zinc-800 p-2"
        onSubmit={(e) => {
          e.preventDefault()
          const line = draft.trimEnd()
          if (!line) return
          onSend(line)
          setDraft("")
        }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="TX to UART0 (Enter sends line)"
          className="min-w-0 flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-2 text-xs font-mono"
          spellCheck={false}
        />
        <Button type="submit" size="sm">
          Send
        </Button>
      </form>
    </section>
  )
}