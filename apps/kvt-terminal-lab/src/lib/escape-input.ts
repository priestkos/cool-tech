export type ParsedSequence = {
  offset: number
  kind: "csi" | "esc" | "osc" | "text" | "c0"
  raw: string
  label: string
}

const HEX = new Set("0123456789abcdefABCDEF")

function readHexByte(source: string, index: number): { value: number; next: number } | null {
  if (index + 1 >= source.length) return null
  const a = source[index]
  const b = source[index + 1]
  if (!a || !b || !HEX.has(a) || !HEX.has(b)) return null
  return { value: Number.parseInt(a + b, 16), next: index + 2 }
}

/** Decode escaped notation (`\\x1b`, `\\e`, `\\n`, …) into raw bytes for the emulator. */
export function unescapeTerminalInput(source: string): string {
  let out = ""
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]
    if (ch !== "\\") {
      out += ch
      continue
    }
    const next = source[i + 1]
    if (next === undefined) {
      out += "\\"
      break
    }
    if (next === "x") {
      const parsed = readHexByte(source, i + 2)
      if (parsed) {
        out += String.fromCodePoint(parsed.value)
        i = parsed.next - 1
        continue
      }
    }
    if (next === "u") {
      const start = i + 2
      const end = source.indexOf("}", start)
      if (end > start) {
        const digits = source.slice(start, end)
        const cp = Number.parseInt(digits, 16)
        if (Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff) {
          out += String.fromCodePoint(cp)
          i = end
          continue
        }
      }
    }
    const single: Record<string, string> = {
      e: "\u001b",
      E: "\u001b",
      a: "\u0007",
      b: "\b",
      f: "\f",
      n: "\n",
      r: "\r",
      t: "\t",
      v: "\v",
      "\\": "\\",
      "'": "'",
      '"': '"',
      "?": "?",
    }
    const mapped = single[next]
    if (mapped !== undefined) {
      out += mapped
      i += 1
      continue
    }
    out += "\\" + next
    i += 1
  }
  return out
}

function csiLabel(body: string): string {
  const params = body.slice(0, -1)
  const final = body.at(-1) ?? ""
  if (final === "m") return `SGR (${params || "reset"})`
  if (final === "H" || final === "f") return `CUP (${params})`
  if (final === "A") return `CUU (${params || 1})`
  if (final === "B") return `CUD (${params || 1})`
  if (final === "C") return `CUF (${params || 1})`
  if (final === "D") return `CUB (${params || 1})`
  if (final === "K") return `EL (${params || 0})`
  if (final === "J") return `ED (${params || 0})`
  if (final === "h" && body.startsWith("?")) return `DECSET (${params.slice(1)})`
  if (final === "l" && body.startsWith("?")) return `DECRST (${params.slice(1)})`
  return `CSI ${body}`
}

/** Linear-time scan of raw string for display (no HTML). */
export function listEscapeSequences(raw: string, max = 200): ParsedSequence[] {
  const items: ParsedSequence[] = []
  let textBuf = ""

  const flushText = (offset: number) => {
    if (textBuf.length === 0) return
    const printable = textBuf
      .replace(/\u0007/g, "BEL")
      .replace(/\r/g, "\\r")
      .replace(/\n/g, "\\n")
      .replace(/\t/g, "\\t")
    items.push({ offset, kind: "text", raw: textBuf, label: `text "${printable.slice(0, 80)}"` })
    textBuf = ""
  }

  for (let i = 0; i < raw.length; i += 1) {
    if (items.length >= max) break
    const code = raw.charCodeAt(i)
    if (code === 0x1b) {
      flushText(i)
      const next = raw[i + 1]
      if (next === "[") {
        let j = i + 2
        while (j < raw.length) {
          const c = raw.charCodeAt(j)
          if (c >= 0x40 && c <= 0x7e) {
            j += 1
            break
          }
          j += 1
        }
        const body = raw.slice(i + 2, j)
        items.push({
          offset: i,
          kind: "csi",
          raw: raw.slice(i, j),
          label: csiLabel(body),
        })
        i = j - 1
        continue
      }
      if (next === "]") {
        let j = i + 2
        while (j < raw.length) {
          if (raw.charCodeAt(j) === 0x07) {
            j += 1
            break
          }
          if (raw[j] === "\u001b" && raw[j + 1] === "\\") {
            j += 2
            break
          }
          j += 1
        }
        const payload = raw.slice(i + 2, j).replace(/\u001b\\$/, "")
        items.push({
          offset: i,
          kind: "osc",
          raw: raw.slice(i, j),
          label: `OSC (${payload.slice(0, 60)})`,
        })
        i = j - 1
        continue
      }
      if (next === undefined) {
        items.push({ offset: i, kind: "esc", raw: "\u001b", label: "ESC" })
        continue
      }
      items.push({
        offset: i,
        kind: "esc",
        raw: raw.slice(i, i + 2),
        label: `ESC ${next}`,
      })
      i += 1
      continue
    }
    if (code < 0x20 && code !== 0x09) {
      flushText(i)
      const names: Record<number, string> = {
        0x07: "BEL",
        0x08: "BS",
        0x0d: "CR",
        0x0a: "LF",
      }
      items.push({
        offset: i,
        kind: "c0",
        raw: raw[i] ?? "",
        label: names[code] ?? `C0 0x${code.toString(16)}`,
      })
      continue
    }
    textBuf += raw[i] ?? ""
  }
  flushText(raw.length)
  return items
}