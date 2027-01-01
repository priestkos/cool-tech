/** Bundled ANSI playback: colors, cursor motion, progress bars (synthetic recording). */

export type Recording = {
  id: string
  title: string
  description: string
  data: string
}

function progressBar(line: number, pct: number, color: number): string {
  const width = 40
  const filled = Math.round((width * pct) / 100)
  const bar = "█".repeat(filled) + "░".repeat(width - filled)
  return `\u001b[${line};1H\u001b[${color}m${bar} ${pct.toString().padStart(3)}%\u001b[0m`
}

const BUILD_DEMO = (() => {
  const lines = [
    "\u001b[2J\u001b[H\u001b[1;1H\u001b[1;36mkvt terminal lab\u001b[0m — bundled ANSI playback",
    "\u001b[2;1H\u001b[90mProgress bars · colors · cursor moves\u001b[0m",
  ]
  let seq = lines.join("\r\n") + "\r\n"
  for (let p = 0; p <= 100; p += 5) {
    seq += progressBar(4, p, 32)
    seq += progressBar(5, Math.min(100, p + 10), 33)
    seq += progressBar(6, Math.max(0, p - 5), 35)
    seq += "\r"
  }
  seq += "\u001b[8;1H\u001b[2K\u001b[1;32m✔\u001b[0m build \u001b[33mcompile\u001b[0m \u001b[34mtest\u001b[0m \u001b[35mdeploy\u001b[0m"
  seq += "\u001b[10;1H\u001b[?25h\u001b[38;5;207msparkles\u001b[0m \u001b[38;5;51m∿\u001b[0m \u001b[7m inverse \u001b[0m"
  return seq
})()

const SPINNER_DEMO =
  "\u001b[2J\u001b[H\u001b[1;1H\u001b[1;33mSpinner + RGB truecolor\u001b[0m\r\n" +
  Array.from({ length: 12 }, (_, i) => {
    const frames = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"]
    const r = 80 + i * 12
    const g = 40 + i * 15
    const b = 200 - i * 10
    return `\u001b[${3 + i};1H\u001b[38;2;${r};${g};${b}m${frames[i % frames.length]} row ${i + 1}\u001b[0m`
  }).join("") +
  "\u001b[15;1H\u001b[2Kdone\u001b[?25h"

export const RECORDINGS: Recording[] = [
  {
    id: "build-progress",
    title: "Build progress",
    description: "Triple progress bars, styled pipeline line, 256-color accents.",
    data: BUILD_DEMO,
  },
  {
    id: "spinner-rgb",
    title: "Spinner + RGB",
    description: "Truecolor rows with braille spinners.",
    data: SPINNER_DEMO,
  },
]

export const BENCH_PAYLOAD = BUILD_DEMO.repeat(8)