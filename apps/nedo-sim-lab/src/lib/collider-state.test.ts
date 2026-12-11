import { describe, expect, test } from 'bun:test'
import { ColliderToggleState } from './collider-state.ts'

describe('ColliderToggleState', () => {
  test('toggle calls setEnabled', () => {
    const calls: string[] = []
    const state = new ColliderToggleState()
    state.setEntries([
      {
        label: 'floor',
        enabled: true,
        setEnabled: (on) => {
          calls.push(on ? 'on' : 'off')
        },
      },
    ])
    state.toggle('floor', false)
    expect(calls).toEqual(['off'])
    expect(state.list()[0]?.enabled).toBe(false)
  })
})