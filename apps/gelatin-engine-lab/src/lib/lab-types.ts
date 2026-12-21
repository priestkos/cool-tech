export type RendererPreference = 'webgpu' | 'webgl2' | 'software'

export type ScenePresetId = 'water' | 'studio' | 'terrain' | 'constraints'

export type MaterialPresetId = 'water-waves' | 'studio-proc' | 'terrain-fbm' | 'flat-plane'

export type LabPage = 'home' | 'field'

export interface UniformControlSpec {
  name: string
  label: string
  min: number
  max: number
  step: number
  defaultValue: number
}

export interface MaterialPresetMeta {
  id: MaterialPresetId
  label: string
  description: string
  uniforms: UniformControlSpec[]
  /** Conservative CPU/GPU cull bound (meters). */
  maxDisplacement: number
  supportsVertexDisplacement: boolean
}

export interface CompiledInspectorSnapshot {
  wgslSurface: string
  wgslVertex: string
  glsl: string
  cpuSource: string
  evalVertexCpuSource: string
  uniforms: { name: string; type: string; defaultValue: unknown }[]
  hasVertexStage: boolean
  maxDisplacement: number
  usedInputs: string[]
  hash: string
  cpuStripped: boolean
}