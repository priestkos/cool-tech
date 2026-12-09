#!/usr/bin/env node
/**
 * Procedural 3DGS-style binary little-endian PLY (Apache-2.0 demo asset — lab-authored).
 */
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.join(root, "../public/assets")
mkdirSync(outDir, { recursive: true })

const C0 = 0.28209479177387814
function rgbToSh(r, g, b) {
  return [(r - 0.5) / C0, (g - 0.5) / C0, (b - 0.5) / C0]
}
function logit(p) {
  return Math.log(p / (1 - p))
}

const n = 1200
const header = `ply
format binary_little_endian 1.0
element vertex ${n}
property float x
property float y
property float z
property float nx
property float ny
property float nz
property float f_dc_0
property float f_dc_1
property float f_dc_2
property float opacity
property float scale_0
property float scale_1
property float scale_2
property float rot_0
property float rot_1
property float rot_2
property float rot_3
end_header
`

const buf = Buffer.alloc(header.length + n * 17 * 4)
buf.write(header, 0, "ascii")
let off = header.length
const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)

for (let i = 0; i < n; i++) {
  const t = (i / n) * Math.PI * 2
  const shell = 0.35 + 0.2 * Math.sin(i * 0.29)
  const x = Math.cos(t) * shell
  const y = Math.sin(t) * shell
  const z = 0.35 * Math.sin(i * 0.11) + 0.1 * Math.cos(i * 0.07)
  const [f0, f1, f2] = rgbToSh(
    0.2 + 0.6 * Math.abs(x),
    0.25 + 0.55 * Math.abs(y),
    0.3 + 0.5 * Math.abs(z),
  )
  const op = logit(0.93)
  const s = Math.log(0.016)
  const vals = [x, y, z, 0, 0, 0, f0, f1, f2, op, s, s, s, 1, 0, 0, 0]
  for (const v of vals) {
    dv.setFloat32(off, v, true)
    off += 4
  }
}

const plyPath = path.join(outDir, "orbital-lab.ply")
writeFileSync(plyPath, buf)
console.log(JSON.stringify({ plyPath, bytes: buf.length, splats: n }))