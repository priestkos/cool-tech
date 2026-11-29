import { FitAddon } from "@xterm/addon-fit"
import { Terminal } from "@xterm/xterm"
import { useEffect, useRef } from "react"
import type { Pty } from "unkernel/web"
import "@xterm/xterm/css/xterm.css"

type TerminalViewProps = {
  pty: Pty | null
  label?: string
  onResize?: (cols: number, rows: number) => void
}

function safeFit(fit: FitAddon, host: HTMLElement) {
  if (host.clientWidth < 8 || host.clientHeight < 8) return null
  try {
    fit.fit()
    return fit.proposeDimensions()
  } catch {
    return null
  }
}

export function TerminalView({
  pty,
  label = "Guest terminal",
  onResize,
}: TerminalViewProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const fitRef = useRef<FitAddon | null>(null)
  const onResizeRef = useRef(onResize)
  onResizeRef.current = onResize

  useEffect(() => {
    if (!hostRef.current) return
    const host = hostRef.current
    const term = new Terminal({
      cursorBlink: true,
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
      fontSize: 13,
      theme: {
        background: "#0a0a0a",
        foreground: "#e4e4e7",
        cursor: "#fafafa",
      },
    })
    const fit = new FitAddon()
    term.loadAddon(fit)
    term.open(host)
    safeFit(fit, host)
    termRef.current = term
    fitRef.current = fit

    const ro = new ResizeObserver(() => {
      const dims = safeFit(fit, host)
      if (dims) onResizeRef.current?.(dims.cols, dims.rows)
    })
    ro.observe(host)

    return () => {
      ro.disconnect()
      term.dispose()
      termRef.current = null
      fitRef.current = null
    }
  }, [])

  useEffect(() => {
    const term = termRef.current
    const host = hostRef.current
    if (!term || !pty || !host) return

    const decoder = new TextDecoder()
    let closed = false
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null

    const pump = async () => {
      reader = pty.output.getReader()
      try {
        for (;;) {
          const { value, done } = await reader.read()
          if (done || closed) break
          if (value?.length) term.write(decoder.decode(value))
        }
      } catch {
        /* pty ended */
      } finally {
        try {
          reader.releaseLock()
        } catch {
          /* already released */
        }
        reader = null
      }
    }
    void pump()

    const onData = term.onData((data: string) => {
      void pty.write(data)
    })

    const fit = fitRef.current
    if (fit) {
      const dims = safeFit(fit, host)
      if (dims) {
        pty.resize(dims.cols, dims.rows)
        onResizeRef.current?.(dims.cols, dims.rows)
      }
    }

    return () => {
      closed = true
      onData.dispose()
      void reader?.cancel()
    }
  }, [pty])

  return (
    <div className="flex min-h-[280px] flex-col gap-2">
      <label
        htmlFor="unkernel-terminal-host"
        className="text-muted-foreground text-xs font-medium"
      >
        {label}
      </label>
      <div
        id="unkernel-terminal-host"
        ref={hostRef}
        className="focus-within:ring-ring min-h-[260px] flex-1 overflow-hidden rounded-md border bg-zinc-950 p-1 focus-within:ring-2"
        tabIndex={0}
        aria-label={label}
      />
    </div>
  )
}