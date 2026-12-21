import { describe, expect, test } from 'bun:test'
import {
  DEFAULT_CONSTRAINT_TOGGLES,
  constraintsForToggles,
  solveConstraintStudio,
} from './constraints-lab'

describe('constraint studio', () => {
  test('default toggles produce positioned nodes', () => {
    const solved = solveConstraintStudio(DEFAULT_CONSTRAINT_TOGGLES)
    expect(solved.nodeList.length).toBeGreaterThan(3)
    const sphere = solved.nodeList.find((n) => n.id === 'sphere')
    expect(sphere?.pos?.[1]).toBeGreaterThan(0.5)
  })

  test('disabling stack changes sphere height', () => {
    const full = solveConstraintStudio(DEFAULT_CONSTRAINT_TOGGLES)
    const off = solveConstraintStudio({ ...DEFAULT_CONSTRAINT_TOGGLES, stack: false })
    const yFull = full.nodeList.find((n) => n.id === 'sphere')?.pos?.[1] ?? 0
    const yOff = off.nodeList.find((n) => n.id === 'sphere')?.pos?.[1] ?? 0
    expect(yFull).not.toBe(yOff)
  })

  test('toggle sets produce different constraint counts', () => {
    const all = constraintsForToggles(DEFAULT_CONSTRAINT_TOGGLES)
    const none = constraintsForToggles({
      ground: false,
      stack: false,
      clearance: false,
      align: false,
    })
    expect(all.length).toBeGreaterThan(none.length)
  })
})