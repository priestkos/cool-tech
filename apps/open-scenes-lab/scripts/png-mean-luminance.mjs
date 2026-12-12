#!/usr/bin/env node
/** Mean RGB luminance of a PNG file (0–255). */
import fs from 'node:fs'
import { PNG } from 'pngjs'

const file = process.argv[2]
if (!file) {
  console.error('usage: node png-mean-luminance.mjs <file.png>')
  process.exit(2)
}
const data = fs.readFileSync(file)
const png = PNG.sync.read(data)
let sum = 0
const n = png.width * png.height
for (let i = 0; i < png.data.length; i += 4) {
  sum += 0.2126 * png.data[i] + 0.7152 * png.data[i + 1] + 0.0722 * png.data[i + 2]
}
process.stdout.write(String(sum / n))