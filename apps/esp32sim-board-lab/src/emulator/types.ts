export type FirmwareManifest = {
  board: string
  flash_mb?: number
  psram_mb?: number
  wifi?: string
  stubs?: string[]
  symbols?: Record<string, string>
  app_direct?: boolean
  files: Record<string, string>
  flash_at?: Record<string, string>
}

export type FirmwarePreset = {
  id: string
  title: string
  note: string
  manifest: string
}

export type Telemetry = {
  timeSec: number
  insns: number
  frames: number
  mips: number
  speed: number | null
  resyncs: number
  cycles: number
}

export type GpioSample = {
  atMs: number
  timeSec: number
  maskHex: string
}

export type SerialLine = {
  src: string
  text: string
}

export type RingLed = [number, number, number]

export type EmulatorSnapshot = {
  board: string | null
  chip: string | null
  status: string
  running: boolean
  telemetry: Telemetry
  serial: SerialLine[]
  gpioHistory: GpioSample[]
  lcd: ImageData | null
  lcdSize: { w: number; h: number } | null
  ringLeds: RingLed[]
  panelLabel: string
}