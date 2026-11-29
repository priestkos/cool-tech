import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const OFFLINE_HOSTS = [
  'editor.pascal.app',
  'gstatic.com',
  'jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
]

describe('zero external runtime requests (static scan)', () => {
  test('app source avoids known CDN hosts', () => {
    const hits: string[] = []
    scanDir(join(import.meta.dir, '../../pascal'), hits)
    expect(hits).toEqual([])
  })
})

function scanDir(dir: string, hits: string[]) {
  const { readdirSync, statSync } = require('node:fs')
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) {
      scanDir(p, hits)
      continue
    }
    if (!/\.(ts|tsx)$/.test(name) || name.endsWith('.test.ts')) continue
    const text = readFileSync(p, 'utf8')
    for (const host of OFFLINE_HOSTS) {
      if (text.includes(host)) hits.push(`${p}: ${host}`)
    }
  }
}