import { Terminal as KvtTerminal } from "@kovalang/kvt-headless"
import xtermPkg from "@xterm/headless"

const { Terminal: XTermTerminal } = xtermPkg

export type BenchResult = {
  engine: "kvt" | "xterm"
  bytes: number
  iterations: number
  totalMs: number
  perIterationMs: number
  mbPerSec: number
}

function writeAll(term: KvtTerminal | InstanceType<typeof XTermTerminal>, payload: string): Promise<void> {
  return new Promise((resolve) => {
    term.write(payload, resolve)
  })
}

export async function runThroughputBench(
  payload: string,
  iterations: number,
): Promise<{ kvt: BenchResult; xterm: BenchResult }> {
  const bytes = new TextEncoder().encode(payload).length

  const kvt = new KvtTerminal({ cols: 120, rows: 40, allowProposedApi: true })
  const warmK = performance.now()
  await writeAll(kvt, payload)
  void warmK

  const t0 = performance.now()
  for (let i = 0; i < iterations; i += 1) {
    await writeAll(kvt, payload)
  }
  const kvtMs = performance.now() - t0
  kvt.dispose()

  const xterm = new XTermTerminal({ cols: 120, rows: 40, allowProposedApi: true })
  await writeAll(xterm, payload)

  const t1 = performance.now()
  for (let i = 0; i < iterations; i += 1) {
    await writeAll(xterm, payload)
  }
  const xtermMs = performance.now() - t1
  xterm.dispose()

  const toMbps = (ms: number) => {
    const totalBytes = bytes * iterations
    return ms > 0 ? totalBytes / (ms / 1000) / (1024 * 1024) : 0
  }

  return {
    kvt: {
      engine: "kvt",
      bytes,
      iterations,
      totalMs: kvtMs,
      perIterationMs: kvtMs / iterations,
      mbPerSec: toMbps(kvtMs),
    },
    xterm: {
      engine: "xterm",
      bytes,
      iterations,
      totalMs: xtermMs,
      perIterationMs: xtermMs / iterations,
      mbPerSec: toMbps(xtermMs),
    },
  }
}