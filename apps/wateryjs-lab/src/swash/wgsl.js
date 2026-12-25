// GLSL body -> one WGSL function for a TSL `wgslFn`, at runtime. Same
// conventions as tools/shader.mjs: uniforms become private globals copied
// from arguments, every texture is read through read_<name>() and its
// handles are threaded through the call chain (WGSL cannot keep textures
// in private storage). Render targets have a native Y-down origin.

const types = { vec4: 'vec4f', mat3: 'mat3x3f' }

export function toWGSL({ GLSLDecoder, WGSLEncoder, Transpiler }, { inputs, images, body, entry, name }) {
  // The encoder drops the group of a unary minus, -(a+b)*c -> -a+b*c.
  // Spell it as a product so the grouping survives.
  const safe = body.replace(/([^\w.)\]\s]|\breturn)(\s*)-\(/g, '$1$2-1.*(')
  const glsl = Object.entries(inputs).map(([k, v]) => 'uniform ' + v + ' ' + k + ';').join('\n') + '\n' + safe
  const shader = new Transpiler(new GLSLDecoder(), new WGSLEncoder()).parse(glsl)
  const controls = Object.entries(inputs)
  const args = ['coord:vec2f', ...controls.map(([k, v]) => 'val_' + k + ':' + types[v])]
  const globals = controls.map(([k, v]) => 'var<private> ' + k + ':' + types[v] + ';')
  const resources = new Map(), functions = [], constants = []
  for (const [k, kind] of Object.entries(images)) {
    const depth = kind === 'depth'
    const handles = new Map([[k, depth ? 'texture_depth_2d' : 'texture_2d<f32>']])
    if (!depth) handles.set(k + 'S', 'sampler')
    resources.set('read_' + k, handles)
    const params = Array.from(handles, ([h, t]) => h + ':' + t)
    args.push(...params)
    params.push('q:vec2f')
    if (!depth) params.push('m:f32')
    const uv = depth || kind === 'colour' ? 'vec2f(q.x,1.-q.y)' : 'q'
    functions.push('fn read_' + k + '(' + params.join(',') + ')->' + (depth ? 'f32' : 'vec4f') + '{' + (depth ?
      'let wh=vec2i(textureDimensions(' + k + '));return textureLoad(' + k + ',clamp(vec2i(' + uv + '*vec2f(wh)),vec2i(0),wh-1),0);' :
      'return textureSampleLevel(' + k + ',' + k + 'S,' + uv + ',m);') + '}')
  }
  // Split the transpiled module into top-level chunks by brace depth.
  const chunks = []
  let depth = 0, current = []
  for (const line of shader.split('\n')) {
    const trimmed = line.trim()
    if (!current.length && (!trimmed || trimmed.startsWith('//'))) continue
    current.push(line)
    for (const ch of line) { if (ch === '{') depth++; else if (ch === '}') depth-- }
    if (depth === 0 && (trimmed.endsWith('}') || trimmed.endsWith(';') || trimmed.endsWith('};'))) {
      chunks.push(current.join('\n'))
      current = []
    }
  }
  if (depth !== 0 || current.length) throw new Error('Unbalanced transpiler output for ' + name)
  const parts = []
  for (const chunk of chunks) {
    const text = chunk.trim()
    if (text.startsWith('fn ')) parts.push(text)
    else if (/^(let|const|var|undefined)\s+\w+\s*:/.test(text)) constants.push(text.replace(/^(let|var|undefined)\s/, 'const '))
    else if (/^(struct Uniforms|@group)/.test(text)) continue
    else throw new Error('Unsupported top-level WGSL in ' + name + ': ' + text.slice(0, 80))
  }
  if (!parts.some(p => p.startsWith('fn ' + entry + '('))) throw new Error('Missing entry ' + entry)
  const clean = s => s.replace(/\buniforms\./g, '')
  for (const part of parts) {
    const signature = part.match(/^fn (\w+)\(/)
    const fname = signature[1], handles = new Map()
    let s = clean(part).replace(/\b(\w+)\(/g, (call, callee) => {
      const reads = resources.get(callee)
      if (!reads?.size || callee === fname) return call
      for (const [k, v] of reads) handles.set(k, v)
      return call + [...reads.keys()].join(',') + ','
    })
    resources.set(fname, handles)
    const params = Array.from(handles, ([k, v]) => k + ':' + v).join(',')
    if (params) s = s.replace(signature[0], signature[0] + params + ',')
    functions.push(s.replace(/\n\n+/g, '\n'))
  }
  const main = [...(resources.get(entry)?.keys() ?? [])]
  return [
    'fn ' + name + '(' + args.join(',') + ')->vec4f{',
    ...controls.map(([k]) => k + '=val_' + k + ';'),
    'return vec4f(' + entry + '(' + [...main, 'coord'].join(',') + '),1.);',
    '}',
    ...globals, ...constants.map(clean), ...functions
  ].join('\n')
}

/** NodeMaterial running the swash body on WebGPU. */
export async function createGpuPass(refs, { inputs, images, body, entry }) {
  const [webgpu, tsl, { default: GLSLDecoder }, { default: WGSLEncoder }, { default: Transpiler }] = await Promise.all([
    import('three/webgpu'), import('three/tsl'), import('three/addons/transpiler/GLSLDecoder.js'),
    import('three/addons/transpiler/WGSLEncoder.js'), import('three/addons/transpiler/Transpiler.js')
  ])
  const code = toWGSL({ GLSLDecoder, WGSLEncoder, Transpiler }, { inputs, images, body, entry, name: 'swashComposite' })
  const { uv, uniform, texture, sampler, wgslFn, vec4, positionLocal } = tsl
  const values = [uv()]
  const textures = []
  for (const [k, type] of Object.entries(inputs)) values.push(uniform(refs[k].value, type))
  for (const [k, kind] of Object.entries(images)) {
    const ref = refs[k], node = texture(ref.value)
    node.getUniformHash = () => node.uuid
    textures.push({ ref, node })
    values.push(node)
    if (kind !== 'depth') values.push(sampler(node))
  }
  const material = new webgpu.NodeMaterial()
  material.name = 'WateryJS swash'
  material.depthTest = material.depthWrite = false
  material.vertexNode = vec4(positionLocal.xy, .5, 1)
  material.fragmentNode = wgslFn(code)(...values)
  material.userData.sync = () => { for (const { ref, node } of textures) node.value = ref.value }
  material.userData.code = code
  return material
}
