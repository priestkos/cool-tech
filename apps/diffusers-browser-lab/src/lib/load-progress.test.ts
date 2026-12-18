import { describe, expect, test } from 'bun:test'
import { createLoadProgressState, downloadPercent, reduceLoadProgress } from './load-progress'

describe('load progress reducer', () => {
  test('tracks component bytes and percent', () => {
    let state = createLoadProgressState()
    state = reduceLoadProgress(state, { phase: 'download', component: 'transformer', loaded: 50, total: 100 })
    const row = state.byComponent.transformer
    expect(row?.loaded).toBe(50)
    expect(downloadPercent(row!)).toBe(50)
  })
})