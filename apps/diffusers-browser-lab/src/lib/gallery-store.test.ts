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

  test('replaces an entry with the same id and lists newest first', async () => {
    const db = new MemoryGalleryDb()
    const png = new Blob([new Uint8Array([1])], { type: 'image/png' })
    await db.put({
      id: 'same',
      createdAt: '2026-01-01T00:00:00.000Z',
      modelId: 'old',
      prompt: 'old',
      seed: 1,
      width: 512,
      height: 512,
      steps: 4,
      guidance: 1,
      timingMs: 10,
      png,
    })
    await db.put({
      id: 'newer',
      createdAt: '2026-02-01T00:00:00.000Z',
      modelId: 'new',
      prompt: 'new',
      seed: 2,
      width: 512,
      height: 512,
      steps: 4,
      guidance: 1,
      timingMs: 20,
      png,
    })
    await db.put({
      id: 'same',
      createdAt: '2026-01-15T00:00:00.000Z',
      modelId: 'replaced',
      prompt: 'replaced',
      seed: 3,
      width: 512,
      height: 512,
      steps: 4,
      guidance: 1,
      timingMs: 30,
      png,
    })
    const list = await db.list()
    expect(list.map((entry) => entry.id)).toEqual(['newer', 'same'])
    expect(list[1]?.modelId).toBe('replaced')
    await db.clear()
    expect(await db.list()).toHaveLength(0)
  })
})