import type { FidelitySample, InputSample, LabFixture } from "./fixture-loader"

export function frameIndexAtTime(t: number, fps: number): number {
  return Math.max(0, Math.round(t * fps))
}

export function clampTime(t: number, durationSeconds: number): number {
  return Math.min(Math.max(0, t), durationSeconds)
}

export function inputAtTime(inputs: InputSample[], t: number): InputSample {
  if (!inputs.length) return { t: 0, axisX: 0, jump: false }
  let current = inputs[0]!
  for (const sample of inputs) {
    if (sample.t > t) break
    current = sample
  }
  return current
}

export function fidelityAtTime(samples: FidelitySample[], t: number): FidelitySample {
  if (!samples.length) {
    throw new Error("fixture has no fidelity samples")
  }
  let current = samples[0]!
  for (const sample of samples) {
    if (sample.t > t) break
    current = sample
  }
  return current
}

export function timelineMarks(fixture: LabFixture): number[] {
  const step = Math.max(1 / fixture.fps, fixture.durationSeconds / 8)
  const marks: number[] = []
  for (let t = 0; t <= fixture.durationSeconds + 1e-6; t += step) {
    marks.push(Math.round(t * 1000) / 1000)
  }
  return marks
}

export function recreationStateAtTime(inputs: InputSample[], t: number) {
  const sample = inputAtTime(inputs, t)
  return {
    x: sample.axisX,
    jump: sample.jump,
    t: sample.t,
  }
}