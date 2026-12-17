/** Software-class GPU for headless WebGL2 captures (llvmpipe via ANGLE GL). */
export function softwareGpuChromiumArgs(): string[] {
  const sandbox = process.getuid?.() === 0 ? ["--no-sandbox"] : []
  return [
    ...sandbox,
    "--ignore-gpu-blocklist",
    "--enable-gpu",
    "--use-gl=angle",
    "--use-angle=gl",
  ]
}

export const chromiumExecutable =
  process.env.CHROMIUM ?? process.env.CHROME_PATH ?? "/usr/bin/google-chrome"