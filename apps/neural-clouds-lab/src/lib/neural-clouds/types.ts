export type LightingMode = "tour" | "neural" | "direct"

export type LabStatus = "loading" | "ready" | "error"

export type LabTelemetry = {
  time: number
  duration: number
  playing: boolean
  loop: boolean
  lightingMode: LightingMode
  compareSplit: number
  manualCompare: boolean
  shotName: string
  fps: number | null
  renderWidth: number
  renderHeight: number
  status: LabStatus
  errorMessage: string | null
}