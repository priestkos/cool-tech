#!/usr/bin/env node
/** CodeQL js/insecure-randomness: three@0.188.0 still uses Math.random in generateUUID. */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const targets = [
  path.join(root, '../node_modules/three/build/three.core.js'),
  path.join(root, '../node_modules/three/build/three.module.js'),
  path.join(root, '../node_modules/three/src/math/MathUtils.js'),
]

const oldBlock = `\tconst d0 = Math.random() * 0xffffffff | 0;
\tconst d1 = Math.random() * 0xffffffff | 0;
\tconst d2 = Math.random() * 0xffffffff | 0;
\tconst d3 = Math.random() * 0xffffffff | 0;
\tconst uuid = _lut[ d0 & 0xff ] + _lut[ d0 >> 8 & 0xff ] + _lut[ d0 >> 16 & 0xff ] + _lut[ d0 >> 24 & 0xff ] + '-' +
\t\t\t_lut[ d1 & 0xff ] + _lut[ d1 >> 8 & 0xff ] + '-' + _lut[ d1 >> 16 & 0x0f | 0x40 ] + _lut[ d1 >> 24 & 0xff ] + '-' +
\t\t\t_lut[ d2 & 0x3f | 0x80 ] + _lut[ d2 >> 8 & 0xff ] + '-' + _lut[ d2 >> 16 & 0xff ] + _lut[ d2 >> 24 & 0xff ] +
\t\t\t_lut[ d3 & 0xff ] + _lut[ d3 >> 8 & 0xff ] + _lut[ d3 >> 16 & 0xff ] + _lut[ d3 >> 24 & 0xff ];`

const newBlock = `\tconst bytes = new Uint8Array( 16 );
\tcrypto.getRandomValues( bytes );
\tbytes[ 6 ] = ( bytes[ 6 ] & 0x0f ) | 0x40;
\tbytes[ 8 ] = ( bytes[ 8 ] & 0x3f ) | 0x80;
\tlet uuid = '';
\tfor ( let i = 0; i < 16; i ++ ) {
\t\tuuid += _lut[ bytes[ i ] ];
\t\tif ( i === 3 || i === 5 || i === 7 || i === 9 ) uuid += '-';
\t}`

let patched = 0
for (const file of targets) {
  if (!fs.existsSync(file)) continue
  let text = fs.readFileSync(file, 'utf8')
  if (text.includes('crypto.getRandomValues( bytes )')) {
    patched++
    continue
  }
  if (!text.includes(oldBlock)) continue
  text = text.replace(oldBlock, newBlock)
  fs.writeFileSync(file, text)
  patched++
}
console.log(`patch-three-uuid: updated ${patched} file(s)`)
if (patched === 0) process.exit(1)