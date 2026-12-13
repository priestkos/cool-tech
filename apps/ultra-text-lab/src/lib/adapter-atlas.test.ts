import { describe, expect, test } from 'bun:test'
import { prefersCpuAtlasForAdapter } from '../scene/ultra-text-scene.ts'

async function withNavigator(value: unknown, run: () => Promise<void>) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value,
  })
  try {
    await run()
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'navigator', descriptor)
    else delete (globalThis as { navigator?: unknown }).navigator
  }
}

function gpu(info: { description?: string; device?: string; vendor?: string }, webdriver = false) {
  return {
    webdriver,
    gpu: { requestAdapter: async () => ({ info }) },
  }
}

describe('prefersCpuAtlasForAdapter', () => {
  test('uses the cpu atlas when WebGPU or an adapter is missing', async () => {
    await withNavigator({}, async () => {
      expect(await prefersCpuAtlasForAdapter()).toBe(true)
    })
    await withNavigator({ gpu: { requestAdapter: async () => null } }, async () => {
      expect(await prefersCpuAtlasForAdapter()).toBe(true)
    })
  })

  test('uses the cpu atlas for software adapters and webdriver', async () => {
    for (const description of ['SwiftShader', 'llvmpipe', 'lavapipe', 'SOFTWARE', 'Google Inc.']) {
      await withNavigator(gpu({ description }), async () => {
        expect(await prefersCpuAtlasForAdapter()).toBe(true)
      })
    }
    await withNavigator(gpu({ vendor: 'nvidia' }, true), async () => {
      expect(await prefersCpuAtlasForAdapter()).toBe(true)
    })
  })

  test('keeps the gpu atlas for a named hardware adapter outside automation', async () => {
    await withNavigator(gpu({ description: 'NVIDIA GeForce', vendor: 'nvidia' }), async () => {
      expect(await prefersCpuAtlasForAdapter()).toBe(false)
    })
  })
})