import { createHash } from "node:crypto"
import { mkdir, writeFile, access } from "node:fs/promises"
import { join } from "node:path"

const RELEASE =
  "https://github.com/pithings/unkernel/releases/download/v0.2.0-261126-fd204d3"

const ASSETS = {
  alpine: {
    url: `${RELEASE}/alpine.erofs`,
    sha256:
      "4253fdcaf3fe289f6a48eb565b5ca1eb43e147e6b9d9985ffbca865b3984a9a8",
    bytes: 4_046_848,
  },
  debian: {
    url: `${RELEASE}/debian.erofs`,
    sha256:
      "18e863fd85a63b26f1b017ad76f560f169e8dde74619f0378f72bfaae22db30d",
    bytes: 77_819_904,
    optional: true,
  },
} as const

async function verify(name: string, path: string, expected: string) {
  const file = Bun.file(path)
  const buf = new Uint8Array(await file.arrayBuffer())
  const hash = createHash("sha256").update(buf).digest("hex")
  if (hash !== expected) {
    throw new Error(`${name}: SHA-256 mismatch (got ${hash})`)
  }
  console.log(`[fetch-assets] ${name}: verified ${buf.length} bytes`)
}

async function fetchOne(
  name: keyof typeof ASSETS,
  outDir: string,
  force = false,
) {
  const spec = ASSETS[name]
  const dest = join(outDir, `${name}.erofs`)
  if (!force) {
    try {
      await access(dest)
      await verify(name, dest, spec.sha256)
      return
    } catch {
      /* download */
    }
  }
  console.log(`[fetch-assets] downloading ${name}…`)
  const res = await fetch(spec.url)
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`)
  const buf = new Uint8Array(await res.arrayBuffer())
  if (buf.length !== spec.bytes) {
    console.warn(
      `[fetch-assets] ${name}: size ${buf.length} (expected ${spec.bytes})`,
    )
  }
  await writeFile(dest, buf)
  await verify(name, dest, spec.sha256)
}

async function main() {
  const outDir = join(import.meta.dir, "..", "public", "distros")
  await mkdir(outDir, { recursive: true })
  await fetchOne("alpine", outDir)
  if (process.env.FETCH_DEBIAN === "1") {
    await fetchOne("debian", outDir, true)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})