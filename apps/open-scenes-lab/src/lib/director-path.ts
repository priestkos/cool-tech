import path from 'node:path'

/** Mirrors the director static-file guard (CodeQL-friendly explicit roots). */
export function isPathUnderAllowedRoots(
  absPath: string,
  webDir: string,
  scenesDir: string,
): boolean {
  const webRoot = path.resolve(webDir) + path.sep
  const scenesRoot = path.resolve(scenesDir) + path.sep
  const resolved = path.resolve(absPath)
  return resolved.startsWith(webRoot) || resolved.startsWith(scenesRoot)
}