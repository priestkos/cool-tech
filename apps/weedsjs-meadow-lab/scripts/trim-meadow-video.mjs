#!/usr/bin/env node
/**
 * Trim Playwright meadow recordings: drop leading black-canvas frames before commit.
 * Samples the left viewport (meadow canvas region) for luminance.
 */
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { spawnSync } from 'node:child_process'

const MEADOW_CROP = { w: 1020, h: 900, x: 0, y: 0 }
const BLACK_MEAN = 18
const GOOD_MEAN = 50
const WHITE_MEAN = 220

function meanLuminancePng(buffer) {
  const png = PNG.sync.read(buffer)
  const { width, height, data } = png
  const { w, h, x, y } = MEADOW_CROP
  const x0 = Math.min(x, width - 1)
  const y0 = Math.min(y, height - 1)
  const x1 = Math.min(x0 + w, width)
  const y1 = Math.min(y0 + h, height)
  let sum = 0
  let n = 0
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      const i = (py * width + px) * 4
      sum += data[i] + data[i + 1] + data[i + 2]
      n++
    }
  }
  return n ? sum / n / 3 : 0
}

function ff(args) {
  const r = spawnSync('ffmpeg', args, { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 })
  if (r.status !== 0) {
    throw new Error(`ffmpeg failed: ${r.stderr?.toString?.() ?? r.status}`)
  }
  return r.stdout
}

function frameMeanAt(input, t) {
  const buf = ff([
    '-hide_banner',
    '-loglevel',
    'error',
    '-ss',
    String(t),
    '-i',
    input,
    '-frames:v',
    '1',
    '-f',
    'image2pipe',
    '-vcodec',
    'png',
    'pipe:1',
  ])
  if (!buf?.length) return null
  return meanLuminancePng(buf)
}

function isMeadowVisible(mean) {
  return mean != null && mean >= GOOD_MEAN && mean <= WHITE_MEAN
}

function findTrimStartSeconds(input, maxProbeSec = 15, step = 0.1) {
  for (let t = 0; t <= maxProbeSec; t += step) {
    const mean = frameMeanAt(input, t)
    if (isMeadowVisible(mean)) return t
  }
  throw new Error(
    `no rendered meadow frame in first ${maxProbeSec}s (need crop mean ${GOOD_MEAN}–${WHITE_MEAN})`,
  )
}

function scanForBlackFrames(input, step = 0.5) {
  const probe = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      input,
    ],
    { encoding: 'utf8' },
  )
  const duration = Number.parseFloat(probe.stdout.trim())
  if (!Number.isFinite(duration)) return []

  const bad = []
  for (let t = 0; t < duration; t += step) {
    const mean = frameMeanAt(input, t)
    if (mean == null) continue
    if (mean < BLACK_MEAN) bad.push({ t, mean })
  }
  return bad
}

export function trimMeadowDemoVideo(rawPath, outPath) {
  const trimAt = findTrimStartSeconds(rawPath)
  const tmp = `${outPath}.tmp.webm`
  ff([
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-ss',
    String(trimAt),
    '-i',
    rawPath,
    '-c:v',
    'libvpx-vp9',
    '-crf',
    '32',
    '-b:v',
    '0',
    '-an',
    tmp,
  ])
  const black = scanForBlackFrames(tmp)
  if (black.length > 0) {
    fs.unlinkSync(tmp)
    throw new Error(
      `trimmed video still has black canvas samples: ${JSON.stringify(black.slice(0, 5))}`,
    )
  }
  fs.renameSync(tmp, outPath)
  const firstMean = meanLuminancePng(
    ff([
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      outPath,
      '-frames:v',
      '1',
      '-f',
      'image2pipe',
      '-vcodec',
      'png',
      'pipe:1',
    ]),
  )
  return { trimAt, firstFrameMean: firstMean }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [raw, out] = process.argv.slice(2)
  if (!raw || !out) {
    console.error('usage: trim-meadow-video.mjs <raw.webm> <out.webm>')
    process.exit(1)
  }
  console.log(JSON.stringify(trimMeadowDemoVideo(raw, out), null, 2))
}