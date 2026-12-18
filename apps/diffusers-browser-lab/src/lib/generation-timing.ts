export type TimingStage = 'idle' | 'loading' | 'generating' | 'done' | 'error' | 'cancelled'

export interface StepTimingSample {
  step: number
  total: number
  msSincePrev: number
  at: number
}

export interface GenerationTimingState {
  stage: TimingStage
  startedAt: number | null
  finishedAt: number | null
  lastStepAt: number | null
  samples: StepTimingSample[]
  lastDenoiseMs: number | null
}

export function createGenerationTimingState(): GenerationTimingState {
  return {
    stage: 'idle',
    startedAt: null,
    finishedAt: null,
    lastStepAt: null,
    samples: [],
    lastDenoiseMs: null,
  }
}

export function startGenerationTiming(state: GenerationTimingState, stage: 'loading' | 'generating'): GenerationTimingState {
  const now = Date.now()
  return {
    ...state,
    stage,
    startedAt: state.startedAt ?? now,
    finishedAt: null,
    lastStepAt: stage === 'generating' ? now : state.lastStepAt,
    samples: stage === 'generating' ? [] : state.samples,
    lastDenoiseMs: null,
  }
}

export function recordDenoiseStep(
  state: GenerationTimingState,
  step: number,
  total: number,
  detailMs?: number,
): GenerationTimingState {
  const now = Date.now()
  const msSincePrev = state.lastStepAt === null ? 0 : now - state.lastStepAt
  const sample: StepTimingSample = { step, total, msSincePrev: detailMs ?? msSincePrev, at: now }
  return {
    ...state,
    stage: 'generating',
    startedAt: state.startedAt ?? now,
    lastStepAt: now,
    samples: [...state.samples, sample],
    lastDenoiseMs: detailMs ?? msSincePrev,
  }
}

export function finishGenerationTiming(state: GenerationTimingState, stage: 'done' | 'error' | 'cancelled'): GenerationTimingState {
  return { ...state, stage, finishedAt: Date.now() }
}

export function elapsedMs(state: GenerationTimingState): number | null {
  if (state.startedAt === null) return null
  const end = state.finishedAt ?? Date.now()
  return end - state.startedAt
}

export function averageStepMs(state: GenerationTimingState): number | null {
  if (state.samples.length === 0) return null
  const sum = state.samples.reduce((a, s) => a + s.msSincePrev, 0)
  return Math.round(sum / state.samples.length)
}