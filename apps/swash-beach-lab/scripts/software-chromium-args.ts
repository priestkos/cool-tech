const LVP_ICD = '/usr/share/vulkan/icd.d/lvp_icd.json'

/** Mesa Lavapipe-only Vulkan loader env (unset SwiftShader overrides). */
export function lavapipeChromiumEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  env.VK_ICD_FILENAMES = process.env.VK_ICD_FILENAMES ?? LVP_ICD
  env.VK_LOADER_DRIVERS_SELECT = process.env.VK_LOADER_DRIVERS_SELECT ?? '*lvp*'
  env.VK_DRIVER_FILES = process.env.VK_DRIVER_FILES ?? LVP_ICD
  delete env.CHROME_USE_SWIFT_SHADER
  return env
}

/** User-requested Dawn/Vulkan path (Lavapipe); SwiftShader may still win on some Chrome builds. */
export function lavapipeWebGpuChromiumArgs(): string[] {
  return [
    '--no-sandbox',
    '--disable-gpu-sandbox',
    '--enable-unsafe-webgpu',
    '--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE,GraphiteDawnVulkan',
    '--use-vulkan=native',
    '--use-angle=vulkan',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
  ]
}

/** Previous ANGLE/GL software path (still SwiftShader WebGPU on this VM). */
export function softwareGpuChromiumArgs(): string[] {
  const sandbox = process.getuid?.() === 0 ? ['--no-sandbox'] : []
  return [...sandbox, ...lavapipeWebGpuChromiumArgs().filter((a) => a !== '--no-sandbox')]
}

/** Prefer stock Chrome; avoid the VM wrapper that forces SwiftShader WebGL. */
export const chromiumExecutable =
  process.env.CHROMIUM ?? process.env.CHROME_PATH ?? '/opt/google/chrome/chrome'

export const LVP_ICD_PATH = LVP_ICD