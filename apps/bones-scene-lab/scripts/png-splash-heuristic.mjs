import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'

const png = PNG.sync.read(readFileSync(process.argv[2]))
let bone = 0
let total = 0
const x0 = Math.floor(png.width * 0.25)
const x1 = Math.floor(png.width * 0.75)
const y0 = Math.floor(png.height * 0.2)
const y1 = Math.floor(png.height * 0.85)

for (let y = y0; y < y1; y++) {
  for (let x = x0; x < x1; x++) {
    const i = (y * png.width + x) * 4
    const r = png.data[i]
    const g = png.data[i + 1]
    const b = png.data[i + 2]
    if (r > 232 && g > 218 && b > 175 && r - b < 70) bone++
    total++
  }
}

process.stdout.write(String(total ? bone / total : 0))