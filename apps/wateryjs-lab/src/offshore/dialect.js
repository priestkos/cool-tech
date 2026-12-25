// One shader source for both backends. The offshore shaders are written in a
// small, explicitly typed WGSL subset and translated to GLSL ES 3.0 for
// THREE.WebGLRenderer. Rules: every `let`/`var` declares its type, float
// literals carry a dot, no structs, pointers, ternaries, `select` or `%`.
// Textures use the macros TEX(name) in parameter lists, TEXARG(name) in calls
// and SAMPLE(name, uv, lod) for an explicit-level read.

const TYPES = {
  f32: 'float', i32: 'int', u32: 'uint', bool: 'bool',
  vec2f: 'vec2', vec3f: 'vec3', vec4f: 'vec4', vec2i: 'ivec2',
  mat3x3f: 'mat3', mat4x4f: 'mat4'
}
const typeName = t => {
  if (!TYPES[t]) throw new Error('Unsupported shader type ' + t)
  return TYPES[t]
}

// Expand NAME(args) with balanced parentheses.
function macro(source, name, expand) {
  let out = '', i = 0
  const re = new RegExp('\\b' + name + '\\(', 'g')
  for (let m; (m = re.exec(source));) {
    let depth = 1, j = m.index + name.length + 1
    const start = j
    for (; j < source.length && depth; j++) {
      if (source[j] === '(') depth++
      else if (source[j] === ')') depth--
    }
    if (depth) throw new Error('Unbalanced ' + name)
    const inner = source.slice(start, j - 1)
    const args = []
    let level = 0, from = 0
    for (let k = 0; k < inner.length; k++) {
      const ch = inner[k]
      if (ch === '(') level++
      else if (ch === ')') level--
      else if (ch === ',' && !level) { args.push(inner.slice(from, k).trim()); from = k + 1 }
    }
    args.push(inner.slice(from).trim())
    out += source.slice(i, m.index) + expand(args.map(a => macro(a, name, expand)))
    i = j
    re.lastIndex = j
  }
  return out + source.slice(i)
}

function expand(source, target) {
  let s = source
  s = macro(s, 'TEX', ([n]) => target === 'wgsl' ? `${n}: texture_2d<f32>, ${n}_s: sampler` : `sampler2D ${n}`)
  s = macro(s, 'TEXARG', ([n]) => target === 'wgsl' ? `${n}, ${n}_s` : n)
  s = macro(s, 'SAMPLE', ([n, uv, lod]) => target === 'wgsl' ?
    `textureSampleLevel(${n}, ${n}_s, ${uv}, ${lod})` : `textureLod(${n}, ${uv}, ${lod})`)
  return s
}

export function toWGSL(source) {
  return expand(source, 'wgsl')
}

export function toGLSL(source) {
  let s = expand(source, 'glsl')
  s = s.replace(/\bfn\s+(\w+)\s*\(([^)]*)\)\s*->\s*(\w+)\s*\{/g, (all, name, params, ret) => {
    const list = params.split(',').map(p => p.trim()).filter(Boolean).map(p => {
      const m = p.match(/^(\w+)\s*:\s*(\w+)$/)
      return m ? typeName(m[2]) + ' ' + m[1] : p
    })
    return `${typeName(ret)} ${name}(${list.join(', ')}) {`
  })
  s = s.replace(/\bconst\s+(\w+)\s*:\s*(\w+)/g, (all, name, type) => `const ${typeName(type)} ${name}`)
  s = s.replace(/\b(?:let|var)\s+(\w+)\s*:\s*(\w+)/g, (all, name, type) => `${typeName(type)} ${name}`)
  if (/\b(?:let|var)\s+\w+\s*=/.test(s)) throw new Error('Untyped declaration in shared shader source')
  s = s.replace(/\b(vec2f|vec3f|vec4f|vec2i|f32|i32|u32|mat3x3f|mat4x4f)\b/g, t => TYPES[t])
  s = s.replace(/\batan2\(/g, 'atan(')
  return s
}

// Numeric literal valid in both languages, negative values parenthesised.
export function lit(x, digits = 7) {
  if (!Number.isFinite(x)) throw new RangeError('Invalid shader literal')
  if (x === 0) return '0.0'
  let s = Math.abs(x).toPrecision(digits)
  if (s.includes('e')) {
    const [m, e] = s.split('e')
    s = (m.includes('.') ? m : m + '.0') + 'e' + e
  } else if (!s.includes('.')) s += '.0'
  return x < 0 ? '(-' + s + ')' : s
}

// Build a backend pair from helpers (dependency order) and an entry function.
// wgslFn uses the first function as its entry, GLSL needs callees first.
export function shaderPair(entry, helpers = '') {
  return { wgsl: toWGSL(entry + '\n' + helpers), glsl: toGLSL(helpers + '\n' + entry) }
}
