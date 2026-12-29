import fs from "node:fs"

const LVP_ICD = "/usr/share/vulkan/icd.d/lvp_icd.json"

/** Mesa Lavapipe-only Vulkan loader when the ICD is present. */
export function lavapipeChromiumEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  env.VK_ICD_FILENAMES = process.env.VK_ICD_FILENAMES ?? LVP_ICD
  env.VK_LOADER_DRIVERS_SELECT = process.env.VK_LOADER_DRIVERS_SELECT ?? "*lvp*"
  env.VK_DRIVER_FILES = process.env.VK_DRIVER_FILES ?? LVP_ICD
  delete env.CHROME_USE_SWIFT_SHADER
  return env
}

export function lavapipeWebGpuChromiumArgs(): string[] {
  return [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu-sandbox",
    "--enable-unsafe-webgpu",
    "--enable-features=Vulkan,DefaultANGLEVulkan,VulkanFromANGLE,GraphiteDawnVulkan",
    "--use-vulkan=native",
    "--use-angle=vulkan",
    "--ignore-gpu-blocklist",
    "--enable-gpu",
    "--disable-dev-shm-usage",
  ]
}

/** SwiftShader WebGPU (fallback when Lavapipe is unavailable). */
export function swiftShaderWebGpuArgs(): string[] {
  return [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu-sandbox",
    "--enable-unsafe-webgpu",
    "--use-webgpu-adapter=swiftshader",
    "--use-angle=swiftshader",
    "--enable-features=Vulkan",
    "--ignore-gpu-blocklist",
    "--disable-dev-shm-usage",
  ]
}

export function softwareGpuChromiumArgs(): string[] {
  if (fs.existsSync(LVP_ICD)) return lavapipeWebGpuChromiumArgs()
  return swiftShaderWebGpuArgs()
}

export function softwareGpuChromiumEnv(): NodeJS.ProcessEnv {
  if (fs.existsSync(LVP_ICD)) return lavapipeChromiumEnv()
  return process.env
}

export const chromiumExecutable =
  process.env.CHROMIUM ?? process.env.CHROME_PATH ?? "/opt/google/chrome/chrome"