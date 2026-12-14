/** Software-class GPU for headless Three.js WebGL captures (avoid SwiftShader per brief). */
export function softwareGpuChromiumArgs(): string[] {
  const sandbox = process.getuid?.() === 0 ? ['--no-sandbox'] : []
  return [
    ...sandbox,
    '--enable-unsafe-webgpu',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
    '--use-gl=angle',
    '--use-angle=gl',
  ]
}

export const chromiumExecutable =
  process.env.CHROMIUM ?? process.env.CHROME_PATH ?? '/usr/bin/google-chrome'