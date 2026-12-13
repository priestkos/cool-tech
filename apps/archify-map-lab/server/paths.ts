import path from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDir = path.dirname(fileURLToPath(import.meta.url))
export const appRoot = path.resolve(serverDir, '..')
export const archifyRoot = path.join(appRoot, 'node_modules', 'archify-upstream')
export const archifyCli = path.join(archifyRoot, 'bin', 'archify.mjs')
export const fixturesDir = path.join(appRoot, 'fixtures')

const SAFE_BASENAME = /^[\w.-]+\.json$/

export function fixturePath(basename: string): string | null {
  if (!SAFE_BASENAME.test(basename)) return null
  const resolved = path.resolve(fixturesDir, basename)
  if (!resolved.startsWith(fixturesDir + path.sep)) return null
  return resolved
}