/** Headless WebGL 2 via SwiftShader (ANGLE) for Three.js stage verification. */
export function webgl2SwiftShaderArgs(): string[] {
  const sandbox = process.getuid?.() === 0 ? ['--no-sandbox'] : []
  return [
    ...sandbox,
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--disable-gpu-sandbox',
  ]
}

export const chromiumExecutable =
  process.env.CHROMIUM ?? process.env.CHROME_PATH ?? '/opt/google/chrome/chrome'