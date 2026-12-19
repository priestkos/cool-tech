import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseMidi } from '../vendor/openpiano/score/src/midi/parse.ts'

function vlq(value: number): number[] {
  const bytes = [value & 0x7f]
  let rest = value >> 7
  while (rest > 0) {
    bytes.unshift((rest & 0x7f) | 0x80)
    rest >>= 7
  }
  return bytes
}

function u16(value: number): number[] {
  return [(value >> 8) & 0xff, value & 0xff]
}

function u32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff]
}

function midiFile(
  tracks: number[][],
  options: { format?: number; division?: number; trackCount?: number } = {},
): ArrayBuffer {
  const format = options.format ?? (tracks.length === 1 ? 0 : 1)
  const division = options.division ?? 480
  const trackCount = options.trackCount ?? tracks.length
  const bytes = [
    0x4d,
    0x54,
    0x68,
    0x64,
    0,
    0,
    0,
    6,
    ...u16(format),
    ...u16(trackCount),
    ...u16(division),
  ]
  for (const track of tracks) {
    bytes.push(0x4d, 0x54, 0x72, 0x6b, ...u32(track.length), ...track)
  }
  return new Uint8Array(bytes).buffer
}

function endTrack(events: number[], ended = true): number[] {
  return ended ? [...events, 0x00, 0xff, 0x2f, 0x00] : events
}

function noteOnOff(pitch: number, velocity = 64, ticks = 480, channel = 0): number[] {
  return [0x00, 0x90 | channel, pitch, velocity, ...vlq(ticks), 0x80 | channel, pitch, 0]
}

describe('parseMidi', () => {
  test('reads a format 0 note and adds the release tail', () => {
    const score = parseMidi(midiFile([endTrack(noteOnOff(60))]), 'demo.mid')
    expect(score.notes).toHaveLength(1)
    expect(score.notes[0]).toMatchObject({ pitch: 60, time: 0, duration: 0.5, channel: 0, track: 0 })
    expect(score.notes[0]?.velocity).toBeCloseTo(64 / 127)
    expect(score.duration).toBe(2)
    expect(score.title).toBe('demo')
    expect(score.warnings).toEqual([])
  })

  test('treats running status and velocity-0 note-on as a release', () => {
    const track = endTrack([
      0x00,
      0x90,
      60,
      64,
      0x00,
      62,
      70,
      ...vlq(480),
      60,
      0,
      0x00,
      62,
      0,
    ])
    const notes = parseMidi(midiFile([track]), 'run.mid').notes
    expect(notes.map((note) => [note.pitch, note.duration])).toEqual([
      [60, 0.5],
      [62, 0.5],
    ])
  })

  test('records damper pedal and lifts it on release', () => {
    const track = endTrack([
      0x00,
      0xb0,
      64,
      127,
      0x00,
      0x90,
      60,
      64,
      ...vlq(480),
      0x80,
      60,
      0,
      0x00,
      0xb0,
      64,
      0,
    ])
    const score = parseMidi(midiFile([track]), 'pedal.mid')
    expect(score.pedals).toEqual([{ time: 0, duration: 0.5, channel: 0 }])
  })

  test('skips notes outside A0-C8 and percussion when a melody exists', () => {
    const track = endTrack([
      ...noteOnOff(20),
      ...noteOnOff(60),
      ...noteOnOff(109),
      ...noteOnOff(36, 64, 480, 9),
    ])
    const score = parseMidi(midiFile([track]), 'skip.mid')
    expect(score.notes.map((note) => note.pitch)).toEqual([60])
    expect(score.warnings).toEqual([
      'Skipped 2 notes outside A0 to C8.',
      'Skipped the percussion part on MIDI channel 10.',
    ])
  })

  test('falls back from a generic track name and strips control characters', () => {
    const named = endTrack([
      0x00,
      0xff,
      0x03,
      0x05,
      ...'Piano'.split('').map((ch) => ch.charCodeAt(0)),
      ...noteOnOff(60),
    ])
    expect(parseMidi(midiFile([named]), 'folder/Moonlight.MIDI').title).toBe('Moonlight')

    const dirty = endTrack([
      0x00,
      0xff,
      0x03,
      0x06,
      ...'A\u0001B  C'.split('').map((ch) => ch.charCodeAt(0)),
      ...noteOnOff(60),
    ])
    expect(parseMidi(midiFile([dirty]), 'ignored.mid').title).toBe('A B  C')
  })

  test('warns when a track has no end marker or a note has no release', () => {
    const open = endTrack(noteOnOff(60), false)
    const score = parseMidi(midiFile([open]), 'open.mid')
    expect(score.warnings).toContain('A track has no end marker.')

    const held = endTrack([0x00, 0x90, 60, 64])
    const heldScore = parseMidi(midiFile([held]), 'held.mid')
    expect(heldScore.warnings).toContain('Some notes have no release. They stop at the end.')
    expect(heldScore.notes[0]?.duration).toBeGreaterThanOrEqual(0.25)
  })

  test('rejects truncated, non-MIDI, format 2, and invalid tempo files', () => {
    expect(() => parseMidi(new Uint8Array([1, 2, 3]).buffer, 'x.mid')).toThrow(
      'Choose a Standard MIDI File (.mid or .midi).',
    )
    expect(() => parseMidi(midiFile([endTrack(noteOnOff(60))], { format: 2 }), 'x.mid')).toThrow(
      'Use a MIDI format 0 or 1 file.',
    )
    expect(() =>
      parseMidi(midiFile([endTrack(noteOnOff(60))], { format: 1, trackCount: 2 }), 'x.mid'),
    ).toThrow('A MIDI track is missing.')

    const badTempo = endTrack([0x00, 0xff, 0x51, 0x02, 0x07, 0xa1, ...noteOnOff(60)])
    expect(() => parseMidi(midiFile([badTempo]), 'x.mid')).toThrow(
      'The MIDI file contains an invalid tempo.',
    )

    const truncated = new Uint8Array(midiFile([endTrack(noteOnOff(60))])).slice(0, 24)
    expect(() => parseMidi(truncated.buffer, 'x.mid')).toThrow('Part of the MIDI file is missing.')
  })

  test('accepts 25 fps SMPTE timing and rejects a zero subframe count', () => {
    const smpte = (256 - 25) * 256 + 40
    const score = parseMidi(midiFile([endTrack(noteOnOff(60, 64, 25))], { division: smpte }), 'smpte.mid')
    expect(score.notes[0]?.duration).toBeCloseTo(0.025)

    const bad = (256 - 25) * 256
    expect(() => parseMidi(midiFile([endTrack(noteOnOff(60))], { division: bad }), 'x.mid')).toThrow(
      'The MIDI file has an invalid frame rate.',
    )
  })

  test('rejects a file with no notes in the piano range', () => {
    expect(() => parseMidi(midiFile([endTrack(noteOnOff(20))]), 'low.mid')).toThrow(
      'No notes are in the 88-key piano range (A0 to C8).',
    )
  })

  test('parses every bundled classical MIDI into piano-range notes', () => {
    const dir = join(import.meta.dir, '../public/music/classics')
    const files = readdirSync(dir).filter((name) => name.endsWith('.mid'))
    expect(files).toHaveLength(8)
    for (const name of files) {
      const bytes = readFileSync(join(dir, name))
      const score = parseMidi(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        name,
      )
      expect(score.notes.length).toBeGreaterThan(0)
      expect(score.duration).toBeGreaterThan(1)
      for (const note of score.notes) {
        expect(note.pitch).toBeGreaterThanOrEqual(21)
        expect(note.pitch).toBeLessThanOrEqual(108)
        expect(note.duration).toBeGreaterThan(0)
      }
    }
  })
})
