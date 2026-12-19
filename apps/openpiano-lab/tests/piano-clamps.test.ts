import { describe, expect, test } from 'bun:test'
import { Piano } from '../vendor/openpiano/audio/src/piano.ts'
import type { Score } from '../vendor/openpiano/score/src/types.ts'

const score: Score = {
  title: 'clamp',
  duration: 10,
  pedals: [],
  notes: [{ id: 0, pitch: 60, time: 0, duration: 1, velocity: 0.5, track: 0, channel: 0 }],
}

describe('piano transport clamps', () => {
  test('seek stays inside the loaded score', () => {
    const piano = new Piano()
    piano.load(score)
    piano.seek(-3)
    expect(piano.time).toBe(0)
    piano.seek(99)
    expect(piano.time).toBe(10)
    piano.seek(4.5)
    expect(piano.time).toBe(4.5)
  })

  test('speed and volume clamp, and non-finite settings throw', () => {
    const piano = new Piano()
    piano.load(score)
    piano.speed = 0.1
    expect(piano.speed).toBe(0.25)
    piano.speed = 9
    expect(piano.speed).toBe(2)
    piano.volume = 4
    expect(piano.volume).toBe(1)
    piano.volume = -1
    expect(piano.volume).toBe(0)
    expect(() => {
      piano.speed = Number.NaN
    }).toThrow('The audio setting must be a finite number.')
    expect(() => {
      piano.seek(Number.POSITIVE_INFINITY)
    }).toThrow('The audio setting must be a finite number.')
  })
})
