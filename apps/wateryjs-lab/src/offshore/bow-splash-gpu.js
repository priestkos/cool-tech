// Native WebGPU material for the bow splash; see bow-splash.js.
import { NodeMaterial } from 'three/webgpu'
import { attribute, positionGeometry, sampler, texture, uniform, varying, wgslFn } from 'three/tsl'
import { splashVertexInputs, splashFragmentInputs } from './bow-splash.js'

export function splashMaterial(sh, u) {
  const uniforms = {}, U = n => uniforms[n] ??= uniform(u[n].value)
  const bind = (inputs, own) => inputs.flatMap(([n, t]) => {
    if (n in own) return [own[n]]
    if (t !== 'tex') return [U(n)]
    const node = texture(u[n].value)
    return [node, sampler(node)]
  })
  const own = { corner: positionGeometry, ia: attribute('iA', 'vec4'), ib: attribute('iB', 'vec4'), ic: attribute('iC', 'vec4') }
  const place = wgslFn(sh.vertex.wgsl)(...bind(splashVertexInputs, own)).toVar()
  const material = new NodeMaterial()
  material.name = 'Bow splash (WGSL)'
  material.positionNode = place.xyz
  material.fragmentNode = wgslFn(sh.fragment.wgsl)(...bind(splashFragmentInputs, {
    uv: varying(positionGeometry.xy, 'vSplashUv'), world: varying(place, 'vSplashWorld'),
    ia: varying(own.ia, 'vSplashA'), ib: varying(own.ib, 'vSplashB'), ic: varying(own.ic, 'vSplashC')
  }))
  material.fog = false
  material.lights = false
  return material
}
