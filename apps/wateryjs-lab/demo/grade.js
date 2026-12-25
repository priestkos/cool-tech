import { ACESFilmicToneMapping, CustomToneMapping, ShaderChunk } from 'three'

// One look for the whole lab, inside the tone mapping every pixel already
// passes: no extra pass, no change for users of the package. ACES first, then
// a gentle curve around mid grey and a lift that favours muted colours.
// Bright, nearly neutral pixels (foam, glints) keep their white, and the
// curve lets go near black.
const contrast = .30, pivot = .37, vibrance = .40
const curve = `
  float grLight = dot(c, vec3(.2126, .7152, .0722));
  float grValue = sqrt(max(grLight, 1e-6));
  float grRatio = 1. + ${contrast.toFixed(3)} * (1. - grValue) * (grValue - ${pivot.toFixed(3)}) * min(1., 4. * grValue);
  c *= grRatio * grRatio;
  grLight *= grRatio * grRatio;
  float grHigh = max(c.r, max(c.g, c.b)), grLow = min(c.r, min(c.g, c.b));
  float grMuted = 1. - (grHigh - grLow) / max(grHigh, 1e-4);
  float grFoam = 1. - smoothstep(.16, .5, grLow);
  c = grLight + (c - grLight) * (1. + ${vibrance.toFixed(3)} * grMuted * grFoam);`

// CPU twin for host colours. WebGL 2 adds scene fog after the tone mapping, so
// a fog that must meet a tone-mapped sky has to be given in display light.
export function displayed(rgb, exposure) {
  const dot = (m, v) => m.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2])
  let c = dot([[.59719, .35458, .04823], [.076, .90834, .01566], [.0284, .13383, .83777]], rgb.map(v => v * exposure / .6))
    .map(v => (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081))
  c = dot([[1.60475, -.53108, -.07367], [-.10208, 1.10813, -.00605], [-.00327, -.07276, 1.07602]], c).map(v => Math.max(0, Math.min(1, v)))
  if (new URLSearchParams(location.search).get('grade') === '0') return c
  let light = .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
  const value = Math.sqrt(Math.max(light, 1e-6))
  const ratio = (1 + contrast * (1 - value) * (value - pivot) * Math.min(1, 4 * value)) ** 2
  c = c.map(v => v * ratio); light *= ratio
  const high = Math.max(...c), low = Math.min(...c), t = Math.max(0, Math.min(1, (low - .16) / .34))
  const lift = 1 + vibrance * (1 - (high - low) / Math.max(high, 1e-4)) * (1 - t * t * (3 - 2 * t))
  return c.map(v => Math.max(0, Math.min(1, light + (v - light) * lift)))
}

export async function grade(renderer) {
  if (new URLSearchParams(location.search).get('grade') === '0') {
    renderer.toneMapping = ACESFilmicToneMapping
    return
  }
  if (renderer.isWebGPURenderer) {
    const { Fn, acesFilmicToneMapping, wgslFn } = await import('three/tsl')
    const look = wgslFn(`fn waterGrade(colour: vec3f) -> vec3f {
  var c: vec3f = colour;${curve.replace(/float (\w+)/g, 'var $1: f32').replace(/vec3\(/g, 'vec3f(')
    .replace(/, (gr\w+ = min)/, '; var $1').replace('c = grLight + (', 'c = vec3f(grLight) + (').replace(/(\W)\.(\d)/g, '$10.$2')}
  return clamp(c, vec3f(0.), vec3f(1.));
}`)
    renderer.library.addToneMapping(Fn(([colour, exposure]) => look(acesFilmicToneMapping(colour, exposure))), CustomToneMapping)
  } else {
    const hook = 'vec3 CustomToneMapping( vec3 color ) { return color; }'
    if (!ShaderChunk.tonemapping_pars_fragment.includes(hook)) return
    ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(hook,
      `vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping(color);${curve}
  return clamp(c, 0., 1.);
}`)
  }
  renderer.toneMapping = CustomToneMapping
}
