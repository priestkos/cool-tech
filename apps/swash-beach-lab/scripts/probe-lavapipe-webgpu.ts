/**
 * Log Chromium WebGPU adapter after Lavapipe-only Vulkan ICD env + Vulkan native flags.
 */
import { chromium } from 'playwright'
import { chromiumExecutable, lavapipeChromiumEnv, lavapipeWebGpuChromiumArgs } from './software-chromium-args.ts'

const url = process.env.LAB_URL ?? 'http://127.0.0.1:5180/'

const browser = await chromium.launch({
  executablePath: chromiumExecutable,
  headless: process.env.HEADLESS !== '0',
  args: lavapipeWebGpuChromiumArgs(),
  env: lavapipeChromiumEnv(),
})
const page = await browser.newPage()
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120_000 })
const probe = await page.evaluate(async () => {
  if (!navigator.gpu) return { error: 'navigator.gpu missing' }
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
  if (!adapter) return { error: 'requestAdapter returned null' }
  const info = adapter.info
  const device = await adapter.requestDevice()
  return {
    info: {
      vendor: info.vendor,
      architecture: info.architecture,
      device: info.device,
      description: info.description,
    },
    limits: {
      maxSampledTexturesPerShaderStage: device.limits.maxSampledTexturesPerShaderStage,
    },
    ready: (window as { __ready?: boolean }).__ready ?? null,
  }
})
console.log(JSON.stringify({ chromiumArgs: lavapipeWebGpuChromiumArgs(), probe }, null, 2))
await browser.close()
const maxTex =
  (probe as { limits?: { maxSampledTexturesPerShaderStage?: number } }).limits
    ?.maxSampledTexturesPerShaderStage ?? 0
if (maxTex <= 16) process.exit(1)