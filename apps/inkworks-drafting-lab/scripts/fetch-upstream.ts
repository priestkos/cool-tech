import { createHash } from "node:crypto"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"

const PIN = "8769b7d4191088a94448294d7bd28ae84d34906c"
const BASE = `https://raw.githubusercontent.com/Moh4696/inkworks-skill/${PIN}`

const KIT_FILES = [
  "skills/inkworks/kit/index.html",
  "skills/inkworks/kit/css/sheet.css",
  "skills/inkworks/kit/js/kit.js",
  "skills/inkworks/kit/js/main.js",
  "skills/inkworks/kit/js/sheet.js",
  "skills/inkworks/kit/js/mechanisms/engine.js",
  "skills/inkworks/kit/js/mechanisms/pump.js",
  "skills/inkworks/kit/js/mechanisms/starter.js",
] as const

const appRoot = path.resolve(import.meta.dir, "..")
const kitRoot = path.join(appRoot, "upstream", "inkworks-kit")
const upstreamRoot = path.join(appRoot, "upstream")

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`fetch ${url}: ${res.status}`)
  return res.text()
}

async function main() {
  const hashes: { path: string; sha256: string }[] = []

  for (const rel of KIT_FILES) {
    const url = `${BASE}/${rel}`
    const body = await fetchText(url)
    const sub = rel.replace("skills/inkworks/kit/", "")
    const out = path.join(kitRoot, sub)
    await mkdir(path.dirname(out), { recursive: true })
    await writeFile(out, body, "utf8")
    hashes.push({
      path: sub,
      sha256: createHash("sha256").update(body).digest("hex"),
    })
    console.log("wrote", sub)
  }

  const license = await fetchText(`${BASE}/LICENSE`)
  await writeFile(path.join(upstreamRoot, "LICENSE"), license, "utf8")

  const pinMd = `# Inkworks upstream pin

- Repository: https://github.com/Moh4696/inkworks-skill
- Commit: \`${PIN}\`
- Title: Rename to Inkworks (1.1.0)
- Committer date: 2026-11-25T13:53:29Z

## File SHA-256

${hashes.map((h) => `- \`${h.path}\`: \`${h.sha256}\``).join("\n")}
`
  await writeFile(path.join(upstreamRoot, "PIN.md"), pinMd, "utf8")
  console.log("PIN.md written")
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})