#!/usr/bin/env node
/**
 * CodeQL js/insecure-randomness: patch three MathUtils.generateUUID to use crypto.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')

const replacement = `function generateUUID() {

\tconst bytes = new Uint8Array(16);
\tcrypto.getRandomValues(bytes);
\tbytes[6] = (bytes[6] & 0x0f) | 0x40;
\tbytes[8] = (bytes[8] & 0x3f) | 0x80;
\tconst uuid =
\t\t_lut[bytes[0]] + _lut[bytes[1]] + _lut[bytes[2]] + _lut[bytes[3]] + '-' +
\t\t_lut[bytes[4]] + _lut[bytes[5]] + '-' +
\t\t_lut[bytes[6]] + _lut[bytes[7]] + '-' +
\t\t_lut[bytes[8]] + _lut[bytes[9]] + '-' +
\t\t_lut[bytes[10]] + _lut[bytes[11]] + _lut[bytes[12]] + _lut[bytes[13]] + _lut[bytes[14]] + _lut[bytes[15]];

\treturn uuid.toLowerCase();

}`

const candidates = [
  path.join(root, 'node_modules/three/build/three.core.js'),
  path.join(root, 'node_modules/three/src/math/MathUtils.js'),
]

for (const file of candidates) {
  if (!fs.existsSync(file)) continue
  let src = fs.readFileSync(file, 'utf8')
  const pattern = /function generateUUID\(\) \{[\s\S]*?\n\}/m
  if (!pattern.test(src)) {
    console.warn(`patch-three-uuid: pattern not found in ${file}`)
    continue
  }
  src = src.replace(pattern, replacement)
  fs.writeFileSync(file, src)
  console.log(`patch-three-uuid: patched ${path.relative(root, file)}`)
}