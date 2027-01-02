/** Software-class GPU flags for headless Bones WebGPU/WebGL2 (ANGLE GL, not SwiftShader-only). */
export function softwareGpuChromiumArgs(): string[] {
  const sandbox = process.getuid?.() === 0 ? ['--no-sandbox'] : []
  return [
    ...sandbox,
    '--enable-unsafe-webgpu',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
    '--use-gl=angle',
    '--use-angle=gl',
    '--enable-features=Vulkan',
  ]
}

export const chromiumExecutable =
  process.env.CHROMIUM ?? process.env.CHROME_PATH ?? '/usr/bin/google-chrome'