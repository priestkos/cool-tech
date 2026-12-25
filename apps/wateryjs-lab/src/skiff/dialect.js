// Portable shader dialect: one GLSL-shaped source, emitted as GLSL ES 3.0
// for WebGLRenderer and as WGSL for a WebGPU wgslFn node. The subset is
// deliberately small so the translation stays mechanical and testable:
//
//  - types float, vec2, vec3, vec4, int, bool; every local is declared on
//    its own line with an initialiser; no swizzle or parameter assignment;
//  - scalars never splat implicitly in min/max/clamp/step on vectors;
//  - WGSL builtin names (atan2, inverseSqrt, select, saturate);
//  - every uniform is a vec4; textures are read only inside the entry with
//    texRT (render target), texMap (data map), texDepth and texFetch.
//
// Renderer-neutral: no DOM, no Three.js import.

const types = { float: 'f32', vec2: 'vec2f', vec3: 'vec3f', vec4: 'vec4f', int: 'i32', bool: 'bool' }
const kinds = ['rt', 'map', 'depth', 'fetch']

function check({ uniforms, textures, source, entry }) {
  if (!Array.isArray(uniforms) || !uniforms.every(n => /^u[A-Z]\w*$/.test(n))) throw new TypeError('Uniform names are u + capital')
  if (!textures || !Object.entries(textures).every(([n, k]) => /^t[A-Z]\w*$/.test(n) && kinds.includes(k)))
    throw new TypeError('Texture names are t + capital with a known kind')
  if (typeof source !== 'string' || !new RegExp('\\b' + entry + '\\(').test(source)) throw new TypeError('Missing entry ' + entry)
}

const glslPrelude = `
#ifndef saturate
#define saturate(a) clamp(a, 0.0, 1.0)
#endif
#define atan2 atan
#define inverseSqrt inversesqrt
float select(float a, float b, bool c) { return c ? b : a; }
vec2 select(vec2 a, vec2 b, bool c) { return c ? b : a; }
vec3 select(vec3 a, vec3 b, bool c) { return c ? b : a; }
vec4 select(vec4 a, vec4 b, bool c) { return c ? b : a; }
`

/** GLSL ES 3.0 fragment code (declarations + functions) for a ShaderMaterial. */
export function toGLSL(spec) {
  check(spec)
  const { uniforms, textures, source } = spec
  const head = uniforms.map(n => 'uniform vec4 ' + n + ';')
  for (const [n, k] of Object.entries(textures)) head.push('uniform ' + (k === 'rt' || k === 'map' ? '' : 'highp ') + 'sampler2D ' + n + ';')
  const body = source
    .replace(/texLod\((\w+),\s*(\w+),\s*(\w+)\)/g, 'textureLod($1, $2, $3)')
    .replace(/texRT\((\w+),\s*([^,()]+)\)/g, 'texture($1, $2)')
    .replace(/texMap\((\w+),\s*([^,()]+)\)/g, 'texture($1, $2)')
    .replace(/texDepth\((\w+),\s*([^,()]+)\)/g, 'texture($1, $2).r')
    .replace(/texFetch\((\w+),\s*([^,()]+),\s*([^,()]+)\)/g, 'texelFetch($1, ivec2($2, $3), 0)')
  return glslPrelude + head.join('\n') + '\n' + body
}

function convert(source) {
  return source
    .replace(/^[ \t]*(float|vec2|vec3|vec4|void|bool|int)[ \t]+(\w+)[ \t]*\(([^)]*)\)[ \t]*\{/gm, (m, ret, name, args) => {
      const list = args.trim() ? args.split(',').map(a => {
        const [t, n, extra] = a.trim().split(/\s+/)
        if (!types[t] || !n || extra) throw new SyntaxError('Unsupported parameter ' + a)
        return n + ': ' + types[t]
      }).join(', ') : ''
      return 'fn ' + name + '(' + list + ')' + (ret === 'void' ? '' : ' -> ' + types[ret]) + ' {'
    })
    .replace(/^const[ \t]+(float|vec2|vec3|vec4|int)[ \t]+(\w+)[ \t]*=/gm, (m, t, n) => 'const ' + n + ': ' + types[t] + ' =')
    .replace(/for[ \t]*\([ \t]*int[ \t]+(\w+)[ \t]*=/g, 'for (var $1: i32 =')
    .replace(/^([ \t]*)(float|vec2|vec3|vec4|int|bool)[ \t]+(\w+)[ \t]*=/gm, (m, ind, t, n) => ind + 'var ' + n + ': ' + types[t] + ' =')
    .replace(/\bvec([234])\(/g, 'vec$1f(')
    .replace(/\bfloat\(/g, 'f32(')
    .replace(/\bint\(/g, 'i32(')
}

function block(code, start) {
  const open = code.indexOf('{', start)
  let depth = 0
  for (let i = open; i < code.length; i++) {
    if (code[i] === '{') depth++
    else if (code[i] === '}' && --depth === 0) return [open, i + 1]
  }
  throw new SyntaxError('Unbalanced braces')
}

/**
 * WGSL for wgslFn: the entry comes first with its own inputs followed by
 * every uniform and texture (and a sampler for rt and map), in that order.
 */
export function toWGSL(spec) {
  check(spec)
  const { uniforms, textures, source, entry } = spec
  const rt = (n, uv) => 'textureSampleLevel(' + n + ', ' + n + '_s, vec2f((' + uv + ').x, 1.0 - (' + uv + ').y), 0.0)'
  const depth = (n, uv) => 'textureLoad(' + n + ', clamp(vec2i(vec2f((' + uv + ').x, 1.0 - (' + uv + ').y) * vec2f(textureDimensions(' + n +
    '))), vec2i(0), vec2i(textureDimensions(' + n + ')) - vec2i(1)), 0)'
  const text = convert(source
    .replace(/texLod\((\w+),\s*(\w+),\s*(\w+)\)/g, 'textureSampleLevel($1, $1_s, $2, $3)')
    .replace(/texRT\((\w+),\s*([^,()]+)\)/g, (m, n, uv) => rt(n, uv.trim()))
    .replace(/texMap\((\w+),\s*([^,()]+)\)/g, (m, n, uv) => 'textureSampleLevel(' + n + ', ' + n + '_s, ' + uv.trim() + ', 0.0)')
    .replace(/texDepth\((\w+),\s*([^,()]+)\)/g, (m, n, uv) => depth(n, uv.trim()))
    .replace(/texFetch\((\w+),\s*([^,()]+),\s*([^,()]+)\)/g, 'textureLoad($1, vec2i($2, $3), 0)'))
  const at = text.search(new RegExp('fn ' + entry + '\\('))
  if (at < 0) throw new SyntaxError('Entry is not a function')
  const [open, close] = block(text, at)
  const header = text.slice(at, open)
  const own = header.match(/\(([^)]*)\)/)[1].trim()
  const extra = uniforms.map(n => 'p_' + n + ': vec4f')
  for (const [n, k] of Object.entries(textures)) {
    extra.push(n + ': ' + (k === 'depth' ? 'texture_depth_2d' : 'texture_2d<f32>'))
    if (k === 'rt' || k === 'map') extra.push(n + '_s: sampler')
  }
  const signature = header.replace(/\(([^)]*)\)/, '(' + [own, ...extra].filter(Boolean).join(', ') + ')')
  const main = signature + '{\n' + uniforms.map(n => '  ' + n + ' = p_' + n + ';').join('\n') + text.slice(open + 1, close)
  const globals = uniforms.map(n => 'var<private> ' + n + ': vec4f;').join('\n')
  return main + '\n' + globals + '\n' + text.slice(0, at) + text.slice(close)
}

/** Order of the wgslFn arguments after the entry's own inputs. */
export function bindingOrder({ uniforms, textures }) {
  const list = uniforms.map(name => ({ name, kind: 'uniform' }))
  for (const [name, kind] of Object.entries(textures)) {
    list.push({ name, kind })
    if (kind === 'rt' || kind === 'map') list.push({ name, kind: 'sampler' })
  }
  return list
}
