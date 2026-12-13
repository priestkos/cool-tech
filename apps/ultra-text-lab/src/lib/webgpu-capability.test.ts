import { describe, expect, test } from 'bun:test'
import { probeWebGpu } from './webgpu-capability.ts'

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

describe('probeWebGpu', () => {
  test('reports a missing GPU', async () => {
    await withNavigator({}, async () => {
      expect(await probeWebGpu()).toEqual({
        status: 'unavailable',
        reason: 'navigator.gpu is missing (WebGPU required)',
      })
    })
  })

  test('reports a missing adapter', async () => {
    await withNavigator(
      { gpu: { requestAdapter: async () => null } },
      async () => {
        expect(await probeWebGpu()).toEqual({
          status: 'unavailable',
          reason: 'No WebGPU adapter (software GPU may be blocked)',
        })
      },
    )
  })

  test('uses description, then device, and stringifies thrown errors', async () => {
    await withNavigator(
      {
        gpu: {
          requestAdapter: async () => ({ info: { description: '', device: 'AMD' } }),
        },
      },
      async () => {
        expect(await probeWebGpu()).toEqual({ status: 'available', adapterName: 'AMD' })
      },
    )
    await withNavigator(
      { gpu: { requestAdapter: async () => { throw new Error('blocked') } } },
      async () => {
        expect(await probeWebGpu()).toEqual({ status: 'unavailable', reason: 'blocked' })
      },
    )
    await withNavigator(
      { gpu: { requestAdapter: async () => { throw 'nope' } } },
      async () => {
        expect(await probeWebGpu()).toEqual({ status: 'unavailable', reason: 'nope' })
      },
    )
  })
})
