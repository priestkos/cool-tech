import fs from 'node:fs'

export const ARTIFACTS_DIR = process.env.STUDIO_ARTIFACTS_DIR ?? '/opt/cursor/artifacts'

export function ensureArtifactsDir() {
  fs.mkdirSync(ARTIFACTS_DIR, { recursive: true })
}