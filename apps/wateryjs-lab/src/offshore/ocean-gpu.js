// Native WebGPU materials for the offshore pass. The WGSL functions come from
// the shared dialect; TSL only binds uniforms, textures and varyings.
import { BackSide, NodeMaterial, NormalBlending } from 'three/webgpu'
import { attribute, positionGeometry, sampler, texture, uniform, uv, varying, wgslFn } from 'three/tsl'
import { skyInputs, sprayFragmentInputs } from './ocean-shader.js'

export function gpuMaterials(sh, u) {
  const uniforms = new Map()
  const U = name => {
    if (!uniforms.has(name)) uniforms.set(name, uniform(u[name].value))
    return uniforms.get(name)
  }
  // Separate texture nodes per stage keep binding visibility simple.
  const tex = name => {
    const node = texture(u[name].value)
    return [node, sampler(node)]
  }
  const bind = (inputs, replace) => inputs.flatMap(([n, t]) => n in replace ? [replace[n]] : t === 'tex'||t==='array' ? tex(n) : [U(n)])

  const ocean = new NodeMaterial()
  ocean.name = 'Offshore water (WGSL)'
  const displaced = wgslFn(sh.vertex.wgsl)(...bind(sh.vertex.inputs, { p: positionGeometry })).toVar()
  ocean.positionNode = displaced.xyz
  const vWorld = varying(displaced.xyz, 'vOffshoreWorld')
  const vGrid = varying(positionGeometry.xz, 'vOffshoreGrid')
  ocean.fragmentNode = wgslFn(sh.fragment.wgsl)(...bind(sh.fragment.inputs, { world: vWorld, grid: vGrid }))
  ocean.fog = false
  ocean.lights = false

  const sky = new NodeMaterial()
  sky.name = 'Offshore sky (WGSL)'
  sky.fragmentNode = wgslFn(sh.sky.wgsl)(...bind(skyInputs, { dir: varying(positionGeometry, 'vOffshoreDir') }))
  sky.side = BackSide
  sky.depthWrite = false
  sky.fog = false
  sky.lights = false

  const spray = new NodeMaterial()
  spray.name = 'Offshore spray (WGSL)'
  const ia = attribute('iA', 'vec4'), ib = attribute('iB', 'vec4')
  const corner = wgslFn(sh.sprayVertex.wgsl)(positionGeometry, ia, ib, U('right'), U('up')).toVar()
  spray.positionNode = corner.xyz
  spray.fragmentNode = wgslFn(sh.sprayFragment.wgsl)(...bind(sprayFragmentInputs, {
    uv: uv(), ib: varying(ib, 'vSprayData'), world: varying(corner.xyz, 'vSprayWorld')
  }))
  spray.transparent = true
  spray.depthWrite = false
  spray.blending = NormalBlending
  spray.fog = false
  spray.lights = false
  return { ocean, sky, spray }
}
