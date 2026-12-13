import { describe, expect, test } from 'bun:test'
import { formatCameraReadout } from './webgpu-capability.ts'

describe('webgpu capability helpers', () => {
  test('formatCameraReadout includes zoom and angles', () => {
    const line = formatCameraReadout({
      center: [12.5, 41.9],
      zoom: 14.2,
      bearing: 0.5,
      pitch: 0.25,
    })
    expect(line).toContain('z 14.20')
    expect(line).toContain('bearing')
    expect(line).toContain('pitch')
  })
})