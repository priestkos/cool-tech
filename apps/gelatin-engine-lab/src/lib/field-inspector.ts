import type { CompiledInspectorSnapshot } from './lab-types'

type FieldGraphLike = {
  wgsl?: string
  wgslVertex?: string
  glsl?: string
  cpu?: (...args: unknown[]) => unknown
  evalVertexCpu?: (...args: unknown[]) => unknown
  uniforms?: { name: string; type: string; defaultValue: unknown }[]
  hasVertexStage?: boolean
  maxDisplacement?: number
  usedInputs?: string[]
  hash?: string
}

function fnSource(fn: unknown): string {
  if (typeof fn !== 'function') return ''
  const text = Function.prototype.toString.call(fn)
  if (text.length < 24 || text.includes('[native code]')) {
    return '// The compiled CPU evaluator is present but its source is not readable in this build.'
  }
  return text
}

export function snapshotFromFieldGraph(fg: FieldGraphLike): CompiledInspectorSnapshot {
  const cpuSource = fnSource(fg.cpu)
  const evalVertexCpuSource = fnSource(fg.evalVertexCpu)
  const cpuStripped =
    typeof fg.cpu === 'function' &&
    cpuSource.startsWith('// The compiled CPU evaluator is present but')
  return {
    wgslSurface: fg.wgsl ?? '',
    wgslVertex: fg.wgslVertex ?? '',
    glsl: fg.glsl ?? '',
    cpuSource,
    evalVertexCpuSource,
    uniforms: fg.uniforms ?? [],
    hasVertexStage: Boolean(fg.hasVertexStage),
    maxDisplacement: fg.maxDisplacement ?? 0,
    usedInputs: fg.usedInputs ?? [],
    hash: fg.hash ?? '',
    cpuStripped,
  }
}