import { describe, expect, test } from 'bun:test'
import { exportDiagramSvg } from './diagram-export'

describe('editor error handling via renderDiagram', () => {
  test('empty source returns ok false without throwing', async () => {
    const outcome = await exportDiagramSvg({ source: '', colors: 'light' })
    expect(outcome.ok).toBe(false)
    if (!outcome.ok) expect(outcome.reason.length).toBeGreaterThan(0)
  })

  test('partial mermaid does not throw', async () => {
    const outcome = await exportDiagramSvg({
      source: '```mermaid\nflowchart LR\n  A-->',
      colors: 'light',
    })
    expect(outcome.ok).toBe(false)
  })

  test('valid bare flowchart exports svg', async () => {
    const outcome = await exportDiagramSvg({
      source: 'flowchart LR\n  A --> B',
      colors: 'light',
    })
    expect(outcome.ok).toBe(true)
    if (outcome.ok) expect(outcome.svg.includes('<svg')).toBe(true)
  })
})