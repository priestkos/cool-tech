import { mkdirSync, writeFileSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const fixture = readFileSync(join(root, "public/fixtures/browser-session-logo.png"))
const { convertBuffer } = await import("@visioncortex/vtracer")
const svg = convertBuffer(new Uint8Array(fixture), { preset: "bw" })
const outDir = join(root, "public/baselines")
mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, "vtracer-browser-session-logo.svg"), svg)
console.log("Wrote stored VTracer baseline SVG")