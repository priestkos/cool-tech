/** Web Audio synthesizer fallback for Salamander FLAC samples (lab build). */

function parseSampleKey(key: string): { midi: number; layer: number; kind: 'note' | 'harm' | 'mech' } {
  if (key === 'mechanics') return { midi: 60, layer: 1, kind: 'mech' }
  const harm = /^harm([LSV]\d?)-(\d+)$/.exec(key)
  if (harm) return { midi: Number(harm[2]), layer: 2, kind: 'harm' }
  const note = /^(\d+)-(\d+)$/.exec(key)
  if (note) return { midi: Number(note[1]), layer: Number(note[2]), kind: 'note' }
  return { midi: 60, layer: 1, kind: 'note' }
}

function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

export async function synthesizeSample(key: string, _decoder?: BaseAudioContext): Promise<AudioBuffer> {
  const cached = readCached(key)
  if (cached) return cached

  const { midi, layer, kind } = parseSampleKey(key)
  const sampleRate = 48000
  const duration = kind === 'mech' ? 0.12 : kind === 'harm' ? 2.5 : 3.2 + layer * 0.15
  const length = Math.round(sampleRate * duration)
  const offline = new OfflineAudioContext(2, length, sampleRate)

  const master = offline.createGain()
  master.gain.value = kind === 'mech' ? 0.35 : 0.22 + layer * 0.04
  master.connect(offline.destination)

  const hz = midiToHz(midi)
  const partials =
    kind === 'mech'
      ? [{ ratio: 1, gain: 1 }]
      : [
          { ratio: 1, gain: 1 },
          { ratio: 2, gain: 0.35 },
          { ratio: 3, gain: 0.18 },
          { ratio: 4.2, gain: 0.08 },
          { ratio: 5.4, gain: 0.04 },
        ]

  for (const partial of partials) {
    const osc = offline.createOscillator()
    osc.type = kind === 'mech' ? 'square' : 'sine'
    osc.frequency.value = hz * partial.ratio
    const gain = offline.createGain()
    const peak = partial.gain * (kind === 'harm' ? 0.45 : 1)
    const attack = kind === 'mech' ? 0.002 : 0.008
    const decay = kind === 'mech' ? 0.08 : 0.9 + layer * 0.12
    gain.gain.setValueAtTime(0, 0)
    gain.gain.linearRampToValueAtTime(peak, attack)
    gain.gain.exponentialRampToValueAtTime(Math.max(1e-4, peak * 0.02), decay)
    gain.gain.setValueAtTime(0, duration)
    osc.connect(gain).connect(master)
    osc.start(0)
    osc.stop(duration)
  }

  const rendered = await offline.startRendering()
  writeCached(key, rendered)
  return rendered
}

const synthCache = new Map<string, AudioBuffer>()

function readCached(key: string): AudioBuffer | undefined {
  return synthCache.get(key)
}

function writeCached(key: string, buffer: AudioBuffer) {
  synthCache.set(key, buffer)
}