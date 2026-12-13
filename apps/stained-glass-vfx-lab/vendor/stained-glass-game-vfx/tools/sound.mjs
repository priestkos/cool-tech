// Render the sound track under node, write a WAV, print the cues and simple levels.
//   node tools/sound.mjs out.wav
import { renderTrack, SR } from '../src/sound.js';
import fs from 'node:fs';
const out = process.argv[2] || 'sound.wav';
const t0 = Date.now();
const { L, R, cues, seconds } = renderTrack();
const ms = Date.now() - t0;
const n = L.length, buf = Buffer.alloc(44 + n * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) { buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4); }
fs.writeFileSync(out, buf);
console.log(`rendered ${seconds} s in ${ms} ms -> ${out}`);
for (const [t, name] of cues) console.log(String(t).padStart(6), name);
// loudness per half second (dBFS rms)
const rows = [];
for (let s = 0; s < seconds; s += 0.5) { let e = 0, c = 0; for (let i = Math.floor(s * SR); i < Math.min(n, Math.floor((s + 0.5) * SR)); i++) { e += L[i] * L[i] + R[i] * R[i]; c += 2; } rows.push(`${s.toFixed(1)}:${(10 * Math.log10(e / Math.max(1, c) + 1e-12)).toFixed(0)}`); }
console.log('rms dBFS per 0.5 s:', rows.join(' '));
