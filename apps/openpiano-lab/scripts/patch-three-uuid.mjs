#!/usr/bin/env node
/** CodeQL: replace Math.random() UUID in three with crypto.getRandomValues (lab patch). */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const targets = [
  path.join(root, '../node_modules/three/build/three.module.js'),
  path.join(root, '../node_modules/three/build/three.core.js'),
]

const needle = `if ( typeof crypto !== 'undefined' && 'randomUUID' in crypto ) {
\t\treturn crypto.randomUUID().toUpperCase().replace( /-/g, '' );
\t}
\t// http://stackoverflow.com/questions/105034/how-to-create-a-guid-uuid-in-javascript/21901632#21901632
\treturn Math.random().toString( 16 ).slice( 2 ) + Math.random().toString( 16 ).slice( 2 );`

const replacement = `if ( typeof crypto !== 'undefined' && 'getRandomValues' in crypto ) {
\t\tconst bytes = new Uint8Array( 16 );
\t\tcrypto.getRandomValues( bytes );
\t\tlet hex = '';
\t\tfor ( let i = 0; i < bytes.length; i ++ ) {
\t\t\thex += bytes[ i ].toString( 16 ).padStart( 2, '0' );
\t\t}
\t\treturn hex.toUpperCase();
\t}
\tthrow new Error( 'Secure randomness is unavailable.' );`

let patched = 0
for (const file of targets) {
  if (!fs.existsSync(file)) continue
  let text = fs.readFileSync(file, 'utf8')
  if (!text.includes('Math.random().toString( 16 ).slice( 2 )')) continue
  if (text.includes('crypto.getRandomValues( bytes )')) {
    patched++
    continue
  }
  text = text.replace(needle, replacement)
  fs.writeFileSync(file, text)
  patched++
}
console.log(`patch-three-uuid: updated ${patched} file(s)`)