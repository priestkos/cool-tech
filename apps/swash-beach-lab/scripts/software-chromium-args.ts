/** Chromium flags for software-class WebGPU (Lavapipe/llvmpipe), not SwiftShader. */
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

/** Prefer stock Chrome; avoid the VM wrapper that forces SwiftShader WebGL. */
export const chromiumExecutable =
  process.env.CHROMIUM ?? process.env.CHROME_PATH ?? '/opt/google/chrome/chrome'