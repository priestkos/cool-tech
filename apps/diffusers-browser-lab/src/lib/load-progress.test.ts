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

  test('keeps prior totals, defaults the component name, and caps percent', () => {
    let state = createLoadProgressState()
    state = reduceLoadProgress(state, { phase: 'download', loaded: 10, total: 40, fromCache: true })
    state = reduceLoadProgress(state, { phase: 'download', loaded: 80 })
    const row = state.byComponent.weights
    expect(row?.total).toBe(40)
    expect(row?.fromCache).toBe(true)
    expect(downloadPercent(row!)).toBe(100)
    expect(downloadPercent({ component: 'x', loaded: 1, total: 0, phase: 'download' })).toBeNull()
    expect(downloadPercent({ component: 'x', loaded: 1, total: null, phase: 'download' })).toBeNull()
  })
})