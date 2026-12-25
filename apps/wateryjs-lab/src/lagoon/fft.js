// Complex FFT, in place, with a positive exponent (spectral synthesis), unnormalized.
// Decimation in time after bit reversal: radix-4 stages, each fusing two radix-2 stages,
// with one leading radix-2 stage when log2(n) is odd. Fixed memory per plan; no allocation while transforming.
export function createFFT(n) {
  if (!Number.isInteger(n) || n < 2 || n > 4096 || (n & (n - 1))) throw new RangeError('FFT size must be a power of two from 2 to 4096')
  const bits = Math.log2(n)
  // Bit-reversal swap pairs (i < r only), flattened.
  const pairs = []
  for (let i = 0; i < n; i++) {
    let r = 0, x = i
    for (let b = 0; b < bits; b++) { r = (r << 1) | (x & 1); x >>= 1 }
    if (i < r) pairs.push(i, r)
  }
  const swaps = Uint16Array.from(pairs)
  // Size of the leading twiddle-free stage; later radix-4 stages have quarter size L = first, 4·first, ...
  const first = bits & 1 ? 2 : 4
  // Per stage and j < L: W^1, W^2, W^3 with W = exp(+2πi j / 4L), stored (cos, sin) in access order.
  const tw = []
  for (let L = first; 4 * L <= n; L *= 4) {
    for (let j = 0; j < L; j++) {
      for (let m = 1; m <= 3; m++) { const a = Math.PI * m * j / (2 * L); tw.push(Math.cos(a), Math.sin(a)) }
    }
  }
  const twiddle = Float64Array.from(tw)

  // Radix-4 butterfly on a, b = a+q, c = a+2q, d = a+3q (bit-reversed input order):
  // b·W², c·W¹, d·W³ then out = A ± C', B ± i·D' with A,B = a ± bW², C',D' = cW ± dW³.
  function line(re, im, offset, stride) {
    const s = stride, end = offset + n * s
    for (let p = 0; p < swaps.length; p += 2) {
      const a = offset + swaps[p] * s, b = offset + swaps[p + 1] * s
      let t = re[a]; re[a] = re[b]; re[b] = t
      t = im[a]; im[a] = im[b]; im[b] = t
    }
    if (first === 2) {
      for (let a = offset; a < end; a += 2 * s) {
        const b = a + s, tr = re[b], ti = im[b]
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti
      }
    } else {
      for (let a = offset; a < end; a += 4 * s) {
        const b = a + s, c = b + s, d = c + s
        const Ar = re[a] + re[b], Ai = im[a] + im[b], Br = re[a] - re[b], Bi = im[a] - im[b]
        const Cr = re[c] + re[d], Ci = im[c] + im[d], Dr = re[c] - re[d], Di = im[c] - im[d]
        re[a] = Ar + Cr; im[a] = Ai + Ci; re[c] = Ar - Cr; im[c] = Ai - Ci
        re[b] = Br - Di; im[b] = Bi + Dr; re[d] = Br + Di; im[d] = Bi - Dr
      }
    }
    let t = 0
    for (let L = first; 4 * L <= n; L *= 4) {
      const q = L * s, block = 4 * q
      for (let j = 0; j < L; j++, t += 6) {
        const c1 = twiddle[t], s1 = twiddle[t + 1], c2 = twiddle[t + 2], s2 = twiddle[t + 3], c3 = twiddle[t + 4], s3 = twiddle[t + 5]
        for (let a = offset + j * s; a < end; a += block) {
          const b = a + q, c = b + q, d = c + q
          const br = re[b] * c2 - im[b] * s2, bi = re[b] * s2 + im[b] * c2
          const cr = re[c] * c1 - im[c] * s1, ci = re[c] * s1 + im[c] * c1
          const dr = re[d] * c3 - im[d] * s3, di = re[d] * s3 + im[d] * c3
          const Ar = re[a] + br, Ai = im[a] + bi, Br = re[a] - br, Bi = im[a] - bi
          const Cr = cr + dr, Ci = ci + di, Dr = cr - dr, Di = ci - di
          re[a] = Ar + Cr; im[a] = Ai + Ci; re[c] = Ar - Cr; im[c] = Ai - Ci
          re[b] = Br - Di; im[b] = Bi + Dr; re[d] = Br + Di; im[d] = Bi - Dr
        }
      }
    }
  }

  // All n columns of a row-major n×n grid at once: same butterflies as line(), but each
  // operand is a whole contiguous row, so inner loops are unit-stride and twiddles load once per row group.
  function columns(re, im) {
    for (let p = 0; p < swaps.length; p += 2) {
      const a0 = swaps[p] * n, b0 = swaps[p + 1] * n
      for (let x = 0; x < n; x++) {
        const a = a0 + x, b = b0 + x
        let t = re[a]; re[a] = re[b]; re[b] = t
        t = im[a]; im[a] = im[b]; im[b] = t
      }
    }
    if (first === 2) {
      for (let a0 = 0; a0 < n * n; a0 += 2 * n) {
        for (let a = a0; a < a0 + n; a++) {
          const b = a + n, tr = re[b], ti = im[b]
          re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti
        }
      }
    } else {
      for (let a0 = 0; a0 < n * n; a0 += 4 * n) {
        for (let a = a0; a < a0 + n; a++) {
          const b = a + n, c = b + n, d = c + n
          const Ar = re[a] + re[b], Ai = im[a] + im[b], Br = re[a] - re[b], Bi = im[a] - im[b]
          const Cr = re[c] + re[d], Ci = im[c] + im[d], Dr = re[c] - re[d], Di = im[c] - im[d]
          re[a] = Ar + Cr; im[a] = Ai + Ci; re[c] = Ar - Cr; im[c] = Ai - Ci
          re[b] = Br - Di; im[b] = Bi + Dr; re[d] = Br + Di; im[d] = Bi - Dr
        }
      }
    }
    let t = 0
    for (let L = first; 4 * L <= n; L *= 4) {
      const q = L * n, block = 4 * q
      for (let j = 0; j < L; j++, t += 6) {
        const c1 = twiddle[t], s1 = twiddle[t + 1], c2 = twiddle[t + 2], s2 = twiddle[t + 3], c3 = twiddle[t + 4], s3 = twiddle[t + 5]
        for (let a0 = j * n; a0 < n * n; a0 += block) {
          for (let a = a0; a < a0 + n; a++) {
            const b = a + q, c = b + q, d = c + q
            const br = re[b] * c2 - im[b] * s2, bi = re[b] * s2 + im[b] * c2
            const cr = re[c] * c1 - im[c] * s1, ci = re[c] * s1 + im[c] * c1
            const dr = re[d] * c3 - im[d] * s3, di = re[d] * s3 + im[d] * c3
            const Ar = re[a] + br, Ai = im[a] + bi, Br = re[a] - br, Bi = im[a] - bi
            const Cr = cr + dr, Ci = ci + di, Dr = cr - dr, Di = ci - di
            re[a] = Ar + Cr; im[a] = Ai + Ci; re[c] = Ar - Cr; im[c] = Ai - Ci
            re[b] = Br - Di; im[b] = Bi + Dr; re[d] = Br + Di; im[d] = Bi - Dr
          }
        }
      }
    }
  }

  // Row-major n×n grid, rows first. Rows without any coefficient are skipped (FFT of zero is zero).
  function grid(re, im, rows) {
    for (let y = 0; y < n; y++) if (!rows || rows[y]) line(re, im, y * n, 1)
    columns(re, im)
  }
  return { n, line, grid }
}
