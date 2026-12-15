import { describe, expect, test } from 'bun:test'
import { markExploreStageReady } from './stage-ready'

function mount() {
  return { dataset: {} as Record<string, string> }
}

describe('markExploreStageReady', () => {
  test('an open curtain is the only ready explore stage', () => {
    const open = mount()
    markExploreStageReady(open as unknown as HTMLElement, true)
    expect(open.dataset).toEqual({
      stageFrame: 'open',
      curtainOpen: 'true',
      stageReady: 'true',
    })

    const closed = mount()
    markExploreStageReady(closed as unknown as HTMLElement, false)
    expect(closed.dataset.stageFrame).toBe('open')
    expect(closed.dataset.curtainOpen).toBe('false')
    expect(closed.dataset.stageReady).toBe('false')
  })
})
