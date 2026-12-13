function isWord(char: string): boolean {
  return (
    (char >= "a" && char <= "z") ||
    (char >= "A" && char <= "Z") ||
    (char >= "0" && char <= "9")
  )
}

function isSpace(char: string): boolean {
  return char === " " || char === "\n"
}

function count(source: string, mark: string): number {
  let found = 0
  let at = source.indexOf(mark)
  while (at >= 0) {
    found++
    at = source.indexOf(mark, at + mark.length)
  }
  return found
}

/**
 * Splits mock assistant Markdown into streaming tokens (word fragments and marks).
 * Ported from vercel-labs/tui `examples/assistant.ts` (v0.2.0).
 */
export function chunkAssistantMarkdown(source: string): string[] {
  const out: string[] = []
  let at = 0
  while (at < source.length) {
    const from = at
    while (at < source.length && isSpace(source[at] ?? "")) {
      at++
    }
    if (at >= source.length) {
      if (out.length > 0) {
        const last = out[out.length - 1]
        out[out.length - 1] = `${last ?? ""}${source.slice(from)}`
      }
      break
    }
    const char = source[at] ?? ""
    if (source.startsWith("```", at)) {
      at += 3
      while (at < source.length && isWord(source[at] ?? "")) {
        at++
      }
    } else if (source.startsWith("**", at)) {
      at += 2
    } else if (char === "#") {
      while (at < source.length && (source[at] === "#" || source[at] === " ")) {
        at++
      }
    } else if (isWord(char)) {
      const stop = at + 1 + (out.length % 2)
      while (at < source.length && at < stop && isWord(source[at] ?? "")) {
        at++
      }
    } else {
      at++
    }
    out.push(source.slice(from, at))
  }
  return out
}

/** Closes open Markdown marks in a partial stream chunk for safe rendering. */
export function settlePartialMarkdown(partial: string): string {
  let out = partial
  const last = out.slice(out.lastIndexOf("\n") + 1)
  if (count(partial, "```") % 2 === 1 || last.startsWith("```")) {
    return partial
  }
  if (count(last, "`") % 2 === 1) {
    out = out.endsWith("`") ? out.slice(0, -1) : `${out}\``
  }
  if (count(last, "**") % 2 === 1) {
    out = out.endsWith("**") ? out.slice(0, -2) : `${out}**`
  }
  return out
}

/** Number of tokens to show given elapsed ms since stream start and total duration. */
export function streamTokenIndex(
  elapsedMs: number,
  tokenCount: number,
  streamMs: number,
): number {
  if (tokenCount <= 0 || streamMs <= 0) {
    return 0
  }
  const t = Math.min(1, Math.max(0, elapsedMs / streamMs))
  return Math.min(tokenCount, Math.ceil(t * tokenCount))
}

export const MOCK_ASSISTANT_ANSWER = [
  "## Latency ridgeline",
  "",
  "This lab uses **tui** `createCanvas` and braille shading. Spikes are generated locally — no network.",
  "",
  "- Mock endpoints rotate every six seconds",
  "- `p50` / `p99` animate with `createTransition`",
  "- Press `q` to quit",
  "",
  "```ts",
  'import { runApp } from "tui"',
  "runApp({ fps: 60, view })",
  "```",
].join("\n")