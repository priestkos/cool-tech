import { useCallback, useEffect, useRef, useState } from "react"
import { Terminal } from "@kovalang/kvt-headless"
import type { Terminal as KvtTerminal } from "@kovalang/kvt-headless"

export function useKvtTerminal(cols = 100, rows = 24) {
  const termRef = useRef<KvtTerminal | null>(null)
  const [terminal, setTerminal] = useState<KvtTerminal | null>(null)
  const [revision, setRevision] = useState(0)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const term = new Terminal({ cols, rows, allowProposedApi: true, scrollback: 2000 })
    termRef.current = term
    setTerminal(term)
    setReady(true)
    setRevision(1)
    return () => {
      term.dispose()
      termRef.current = null
      setTerminal(null)
    }
  }, [cols, rows])

  const write = useCallback(async (data: string) => {
    const term = termRef.current
    if (!term) return
    await new Promise<void>((resolve) => term.write(data, resolve))
    setRevision((n) => n + 1)
  }, [])

  const reset = useCallback(() => {
    termRef.current?.reset()
    setRevision((n) => n + 1)
  }, [])

  return {
    ready,
    terminal,
    revision,
    write,
    reset,
  }
}