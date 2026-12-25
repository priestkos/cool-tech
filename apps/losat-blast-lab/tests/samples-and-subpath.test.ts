import { describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { gunzipSync } from "node:zlib"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const BASE = "/apps/losat-blast-lab/"

const NUCLEOTIDE = /^[ACGTURYSWKMBDHVN]+$/i
const PROTEIN = /^[ABCDEFGHIKLMNPQRSTVWXYZ*]+$/i

function parseFasta(text: string): { header: string; sequence: string }[] {
  const records: { header: string; sequence: string }[] = []
  let current: { header: string; sequence: string } | null = null
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith(">")) {
      current = { header: line.slice(1), sequence: "" }
      records.push(current)
      continue
    }
    if (!current) throw new Error("sequence before header")
    current.sequence += line
  }
  return records
}

describe("bundled FASTA samples", () => {
  const pairs = [
    ["blastn-query.fasta", NUCLEOTIDE, 3],
    ["blastn-subject.fasta", NUCLEOTIDE, 6],
    ["blastp-query.faa", PROTEIN, 8],
    ["blastp-subject.faa", PROTEIN, 13],
    ["tblastx-query.fasta", NUCLEOTIDE, 1],
    ["tblastx-subject.fasta", NUCLEOTIDE, 1],
  ] as const

  for (const [file, alphabet, count] of pairs) {
    test(`${file} is well-formed FASTA with ${count} records`, () => {
      const text = readFileSync(join(root, "samples", file), "utf8")
      const records = parseFasta(text)
      expect(records).toHaveLength(count)
      for (const record of records) {
        expect(record.header.length).toBeGreaterThan(0)
        expect(record.sequence.length).toBeGreaterThan(0)
        expect(record.sequence).toMatch(alphabet)
      }
    })
  }
})

describe("subpath deploy pins", () => {
  test("index, manifest, and sample loader stay under the lab base", () => {
    const html = readFileSync(join(root, "web/index.html"), "utf8")
    const manifest = JSON.parse(readFileSync(join(root, "web/manifest.webmanifest"), "utf8")) as {
      id: string
      start_url: string
      icons: { src: string }[]
    }
    const loader = readFileSync(join(root, "web/lab-samples.js"), "utf8")
    expect(html).toContain(`src="${BASE}lab-samples.js"`)
    expect(html).toContain(`href="${BASE}manifest.webmanifest"`)
    expect(html).not.toMatch(/(?:src|href)="\/(?!apps\/losat-blast-lab\/)/)
    expect(manifest.id).toBe(BASE)
    expect(manifest.start_url).toBe(BASE)
    for (const icon of manifest.icons) expect(icon.src.startsWith(BASE)).toBe(true)
    expect(loader).toContain(`var BASE = "${BASE}"`)
    expect(loader).toContain('data-sample')
    for (const key of ["blastn", "blastp", "tblastx"]) {
      expect(loader).toContain(`${key}:`)
      expect(html).toContain(`data-sample="${key}"`)
    }
  })

  test("vendored engine gzip files match the pinned uncompressed digests", () => {
    const serial = gunzipSync(readFileSync(join(root, "web/engine/losat-web-serial-678b3b424192f2e3.wasm.gzip")))
    const threads = gunzipSync(readFileSync(join(root, "web/engine/losat-web-threads-4e1b993eb9fb6964.wasm.gzip")))
    expect(serial.byteLength).toBe(28_359_201)
    // The committed threads gzip unpacks to the shared-memory-guard transform.
    expect(threads.byteLength).toBe(32_931_230)
    expect(createHash("sha256").update(serial).digest("hex")).toBe(
      "678b3b424192f2e31f30b55428b88283fbd04f02d7a401c9587a0f878d848aad",
    )
    expect(createHash("sha256").update(threads).digest("hex")).toBe(
      "4e1b993eb9fb6964f949e292bd20057e290a1ba2722b485db203b265f6c8f83d",
    )
  })
})

describe("copy-dist", () => {
  test("copies the patched web tree and the FASTA samples into dist", () => {
    const result = spawnSync(process.execPath, [join(root, "scripts/copy-dist.mjs")], {
      encoding: "utf8",
    })
    expect(result.status).toBe(0)
    expect(existsSync(join(root, "dist/index.html"))).toBe(true)
    expect(existsSync(join(root, "dist/lab-samples.js"))).toBe(true)
    expect(existsSync(join(root, "dist/samples/blastn-query.fasta"))).toBe(true)
    expect(existsSync(join(root, "dist/engine/losat-web-serial-678b3b424192f2e3.wasm.gzip"))).toBe(true)
  })
})
