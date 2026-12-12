/** Chromium flags for CI captures using software-class WebGPU (Lavapipe/llvmpipe), not SwiftShader. */
export function softwareGpuChromiumArgs(): string[] {
  const sandbox = process.getuid?.() === 0 ? ['--no-sandbox'] : []
  // ANGLE SwiftShader (--use-angle=swiftshader) yields a zero framebuffer for ultra-text on Three r187.
  return [
    ...sandbox,
    '--enable-unsafe-webgpu',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ]
}

export const SWIFTSHADER_BREAKS_ULTRA_TEXT =
  'Chromium with --use-angle=swiftshader presents a zero/black ultra-text canvas while glyph stats stay non-zero.'

export const chromiumExecutable =
  process.env.CHROMIUM ?? process.env.CHROME_PATH ?? '/usr/bin/google-chrome'