/**
 * Records WebGPU adapter features for SOFTWARE_GPU.md and the PR.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import {
  chromiumExecutable,
  lavapipeChromiumEnv,
  lavapipeWebGpuChromiumArgs,
  swiftShaderWebGpuArgs,
  LVP_ICD_PATH,
} from './software-chromium-args.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const docsDir = path.join(__dirname, '../docs')
fs.mkdirSync(docsDir, { recursive: true })

const REQUIRED = [
  'atomic-vec2u-min-max',
  'subgroups',
  'texture-formats-tier1',
  'float32-filterable',
] as const

async function probe(label: string, args: string[], env: NodeJS.ProcessEnv) {
  const chromePath = fs.existsSync(chromiumExecutable) ? chromiumExecutable : undefined
  const browser = await chromium.launch({
    ...(chromePath ? { executablePath: chromePath } : {}),
    args,
    env,
  })
  const page = await browser.newPage()
  await page.goto('https://example.com', { waitUntil: 'domcontentloaded', timeout: 60_000 })
  const result = await page.evaluate(async (required) => {
    if (!navigator.gpu) return { error: 'no navigator.gpu' }
    const adapter = await navigator.gpu.requestAdapter()
    if (!adapter) return { error: 'no adapter' }
    const info = adapter.info ?? {}
    const features = [...adapter.features].sort()
    const limits = {
      maxComputeWorkgroupStorageSize: adapter.limits.maxComputeWorkgroupStorageSize,
      maxBufferSize: adapter.limits.maxBufferSize,
      maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize,
    }
    const missing = required.filter((f) => !adapter.features.has(f))
    const shortLimits: string[] = []
    if (limits.maxComputeWorkgroupStorageSize < 25 * 1024) {
      shortLimits.push('maxComputeWorkgroupStorageSize>=25KiB')
    }
    return {
      vendor: (info as GPUAdapterInfo).vendor ?? '',
      architecture: (info as GPUAdapterInfo).architecture ?? '',
      description: (info as { description?: string }).description ?? '',
      features,
      limits,
      missing,
      shortLimits,
    }
  }, [...REQUIRED])
  await browser.close()
  return { label, argsHint: args.slice(0, 4).join(' '), result }
}

const hasLvp = fs.existsSync(LVP_ICD_PATH)
const probes = [
  await probe('swiftshader', swiftShaderWebGpuArgs(), process.env),
  ...(hasLvp ? [await probe('lavapipe-vulkan', lavapipeWebGpuChromiumArgs(), lavapipeChromiumEnv())] : []),
]

const out = {
  probedAtUtc: new Date().toISOString(),
  lavapipeIcdPresent: hasLvp,
  probes,
}
const jsonPath = path.join(docsDir, 'webgpu-probe.json')
fs.writeFileSync(jsonPath, `${JSON.stringify(out, null, 2)}\n`)
console.log(JSON.stringify(out, null, 2))