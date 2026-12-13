/** Chromium flags for CI captures using software-class WebGPU (Lavapipe/llvmpipe), not SwiftShader. */
export function softwareGpuChromiumArgs(): string[] {
  const sandbox = process.getuid?.() === 0 ? ['--no-sandbox'] : []
  return [...sandbox, '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--enable-gpu']
}

export const SWIFTSHADER_BREAKS_IMMERSIVE_MAP =
  'Chromium with --use-angle=swiftshader previously produced all-black WebGPU frames for ImmersiveMap in this repo.'

export const chromiumExecutable =
  process.env.CHROMIUM ?? process.env.CHROME_PATH ?? '/usr/bin/google-chrome'