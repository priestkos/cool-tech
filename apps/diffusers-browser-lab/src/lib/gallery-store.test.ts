import { describe, expect, test } from 'bun:test'
import { MemoryGalleryDb } from './gallery-store'

describe('gallery store', () => {
  test('persists entries in memory db', async () => {
    const db = new MemoryGalleryDb()
    await db.put({
      modelId: 'test',
      prompt: 'hello',
      seed: 1,
      width: 512,
      height: 512,
      steps: 4,
      guidance: 1,
      timingMs: 100,
      png: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
    })
    const list = await db.list()
    expect(list).toHaveLength(1)
    await db.delete(list[0]!.id)
    expect(await db.list()).toHaveLength(0)
  })
})