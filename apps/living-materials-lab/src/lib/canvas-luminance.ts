/** Mean RGB of canvas readback (0–255); ignores alpha. */
export function meanRgbFromImageData(data: Uint8ClampedArray): number {
  let sum = 0
  let n = 0
  for (let i = 0; i < data.length; i += 4) {
    sum += data[i]! + data[i + 1]! + data[i + 2]!
    n++
  }
  return n === 0 ? 0 : sum / n / 3
}