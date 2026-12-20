import { describe, expect, test } from 'bun:test'
import type { Note } from '../vendor/openpiano/score/src/types.ts'
import { groupAttacks } from '../vendor/openpiano/fingering/src/attacks.ts'
import { planFingering, planPerformance } from '../vendor/openpiano/fingering/src/index.ts'
import { canPlay } from '../vendor/openpiano/fingering/src/reach.ts'

function note(
  id: number,
  pitch: number,
  time: number,
  duration = 0.4,
  velocity = 0.8,
  track = 0,
  channel = 0,
): Note {
  return { id, pitch, time, duration, velocity, track, channel }
}

describe('groupAttacks', () => {
  test('drops notes outside the piano, non-integer pitches, and non-positive durations', () => {
    const groups = groupAttacks([
      note(1, 20, 0),
      note(2, 21, 0),
      note(3, 108, 0.1),
      note(4, 109, 0.2),
      note(5, 60.5, 0.3),
      note(6, 64, Number.NaN),
      note(7, 65, 0.4, 0),
      note(8, 66, 0.5, Number.POSITIVE_INFINITY),
    ])
    expect(groups.map((group) => group.notes.map((item) => item.pitch))).toEqual([[21], [108]])
  })

  test('groups onsets inside a 30 ms window and starts a new attack at 30 ms', () => {
    const groups = groupAttacks([note(1, 60, 0), note(2, 64, 0.029), note(3, 67, 0.03)])
    expect(groups).toHaveLength(2)
    expect(groups[0]?.notes.map((item) => item.pitch)).toEqual([60, 64])
    expect(groups[1]?.notes.map((item) => item.pitch)).toEqual([67])
  })

  test('keeps the longer unison when two voices strike the same key together', () => {
    const groups = groupAttacks([note(1, 60, 0, 0.2, 0.9), note(2, 60, 0, 0.5, 0.2)])
    expect(groups[0]?.notes).toHaveLength(1)
    expect(groups[0]?.notes[0]?.id).toBe(2)
    expect(groups[0]?.notes[0]?.duration).toBe(0.5)
  })

  test('extends a staggered unison until the later voice releases', () => {
    const groups = groupAttacks([note(1, 60, 0, 0.2, 0.8), note(2, 60, 0.01, 0.4, 0.5)])
    expect(groups[0]?.notes).toHaveLength(1)
    expect(groups[0]?.notes[0]?.id).toBe(1)
    expect(groups[0]?.notes[0]?.duration).toBeCloseTo(0.41)
  })

  test('does not reorder the caller note list', () => {
    const source = [note(2, 64, 0), note(1, 60, 0)]
    groupAttacks(source)
    expect(source.map((item) => item.id)).toEqual([2, 1])
  })
})

describe('canPlay', () => {
  test('accepts an empty hand and a close triad, and rejects six notes or a two-octave span', () => {
    expect(canPlay([], 'right')).toBe(true)
    expect(canPlay([note(1, 60, 0), note(2, 64, 0), note(3, 67, 0)], 'right')).toBe(true)
    expect(
      canPlay(
        [note(1, 60, 0), note(2, 62, 0), note(3, 64, 0), note(4, 65, 0), note(5, 67, 0), note(6, 69, 0)],
        'right',
      ),
    ).toBe(false)
    expect(canPlay([note(1, 21, 0), note(2, 108, 0)], 'right')).toBe(false)
  })
})

describe('planPerformance', () => {
  test('returns empty results for an empty score and leaves off-keyboard notes unplayed', () => {
    expect(planPerformance([])).toEqual({ notes: [], unplayed: [] })
    const offKeyboard = planPerformance([note(1, 10, 0), note(2, 120, 0.1)])
    expect(offKeyboard.notes).toEqual([])
    expect(offKeyboard.unplayed.map((item) => item.id)).toEqual([1, 2])
  })

  test('puts a low simultaneous note in the left hand and a high note in the right', () => {
    const performance = planPerformance([note(1, 48, 0, 0.5), note(2, 72, 0, 0.5), note(3, 20, 0.2)])
    const byId = Object.fromEntries(performance.notes.map((item) => [item.id, item]))
    expect(byId[1]?.hand).toBe('left')
    expect(byId[2]?.hand).toBe('right')
    expect(performance.unplayed.map((item) => item.id)).toEqual([3])
    for (const played of performance.notes) {
      expect(played.finger).toBeGreaterThanOrEqual(1)
      expect(played.finger).toBeLessThanOrEqual(5)
      expect(played.release).toBeGreaterThan(played.time)
    }
  })

  test('keeps a two-staff texture on separate hands', () => {
    const performance = planPerformance([
      note(1, 48, 0, 0.5, 0.8, 0, 0),
      note(2, 52, 0.5, 0.5, 0.8, 0, 0),
      note(3, 72, 0, 0.5, 0.8, 1, 1),
      note(4, 76, 0.5, 0.5, 0.8, 1, 1),
    ])
    const hands = Object.fromEntries(performance.notes.map((item) => [item.id, item.hand]))
    expect(hands[1]).toBe('left')
    expect(hands[2]).toBe('left')
    expect(hands[3]).toBe('right')
    expect(hands[4]).toBe('right')
  })

  test('assigns a close triad to one hand with pitch-ordered fingers', () => {
    const performance = planPerformance([note(1, 60, 0), note(2, 64, 0), note(3, 67, 0)])
    expect(performance.notes).toHaveLength(3)
    const ordered = [...performance.notes].sort((a, b) => a.pitch - b.pitch)
    expect(new Set(ordered.map((item) => item.hand)).size).toBe(1)
    expect(ordered[0]!.finger).toBeLessThan(ordered[1]!.finger)
    expect(ordered[1]!.finger).toBeLessThan(ordered[2]!.finger)
  })

  test('drops notes a wide twelve-note chord cannot reach', () => {
    const chord = Array.from({ length: 12 }, (_, index) => note(index + 1, 36 + index * 6, 0))
    const performance = planPerformance(chord)
    expect(performance.notes.length).toBeLessThanOrEqual(10)
    expect(performance.unplayed.length).toBeGreaterThan(0)
    expect(performance.notes.length + performance.unplayed.length).toBe(12)
  })

  test('lifts a repeated key before the second strike', () => {
    const performance = planPerformance([note(1, 72, 0, 0.5), note(2, 72, 0.2, 0.5)])
    const first = performance.notes.find((item) => item.id === 1)
    const second = performance.notes.find((item) => item.id === 2)
    expect(first?.release).toBeLessThanOrEqual(0.2)
    expect(second?.time).toBe(0.2)
  })

  test('planFingering returns the same played notes as planPerformance', () => {
    const source = [note(1, 48, 0), note(2, 72, 0.1)]
    expect(planFingering(source)).toEqual(planPerformance(source).notes)
  })
})
