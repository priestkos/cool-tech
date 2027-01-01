function assetUrl(path) {
  const clean = path.replace(/^\.\//, '');
  if (typeof document !== 'undefined') {
    return new URL(clean, document.baseURI).href;
  }
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || './';
  return base + clean;
}

const vertexSource = `#version 300 es
void main(){
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(pos*2.-1.,0.,1.);
}`;

function program(gl, fragmentSource) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexSource],
    [gl.FRAGMENT_SHADER, fragmentSource],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl
      .getAttachedShaders(program)
      .map((s) => gl.getShaderInfoLog(s))
      .join('\n');
    throw new Error(log || gl.getProgramInfoLog(program));
  }
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  gl.useProgram(program);
  for (const [index, name] of [
    'field',
    'fine',
    'probes',
    'noiseMap',
    'history',
    'frame',
    'sunVolume',
    'seaShadow',
    'sunBlur',
    'scratch',
    'shape',
    'traced',
    'moments',
  ].entries()) {
    if (uniforms[name]) gl.uniform1i(uniforms[name], index);
  }
  return { program, uniforms };
}

function setupTexture(gl, target, unit, wrap, wrapY = wrap) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  const texture = gl.createTexture();
  gl.bindTexture(target, texture);
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrapY);
  if (target === gl.TEXTURE_3D) gl.texParameteri(target, gl.TEXTURE_WRAP_R, wrap);
  return texture;
}

async function fetchChecked(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load ' + url);
  return response;
}

async function volume(gl, file, unit, w, h, d, rgba = false, repeatY = false) {
  // Static hosts can serve precompressed grids without content negotiation.
  // Older browsers still have the plain binary files to fall back on.
  // This lab ships uncompressed `.bin` grids only (no `.bin.gz` on static hosting).
  const packed = false;
  const response = await fetchChecked(assetUrl('volumes/' + file + (packed ? '.bin.gz' : '.bin')));
  const decoded =
    packed && !response.headers.get('Content-Encoding')
      ? new Response(response.body.pipeThrough(new DecompressionStream('gzip')))
      : response;
  const data = new Uint8Array(await decoded.arrayBuffer());
  if (data.length !== w * h * d * (rgba ? 4 : 1)) throw new Error('Incomplete volume ' + file);
  const texture = setupTexture(
    gl,
    gl.TEXTURE_3D,
    unit,
    gl.REPEAT,
    repeatY ? gl.REPEAT : gl.CLAMP_TO_EDGE
  );
  gl.texImage3D(
    gl.TEXTURE_3D,
    0,
    rgba ? gl.RGBA8 : gl.R8,
    w,
    h,
    d,
    0,
    rgba ? gl.RGBA : gl.RED,
    gl.UNSIGNED_BYTE,
    data
  );
  return texture;
}

// Bake light only when its direction changes. The filters average
// transmittance over successively wider neighborhoods for the neural inputs.
function createSunMaps(gl, shader, blur) {
  const buffer = gl.createFramebuffer();
  const depth = setupTexture(gl, gl.TEXTURE_3D, 6, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
  const scratch = setupTexture(gl, gl.TEXTURE_3D, 9, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
  const filtered = setupTexture(gl, gl.TEXTURE_3D, 8, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
  const water = setupTexture(gl, gl.TEXTURE_2D, 7, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  // Attaching a different layer to the same framebuffer on each draw
  // forces repeated validation in the driver. Reuse the complete targets.
  const planes = new Map();
  function allocatePlanes(texture, count) {
    planes.set(
      texture,
      Array.from({ length: count }, (_, i) => {
        const fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, texture, 0, i);
        return fb;
      })
    );
  }
  let previous = '',
    layers = 0;
  return function update(sun, customSun, step) {
    const nextLayers = step > 1.1 ? 24 : step > 0.75 ? 48 : 64;
    const key = [customSun, nextLayers, ...sun].join(',');
    if (key === previous) return;
    previous = key;
    const width = nextLayers * 3;
    const sea = width * 4;
    if (layers !== nextLayers) {
      layers = nextLayers;
      gl.activeTexture(gl.TEXTURE6);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, width, width, layers, 0, gl.RG, gl.UNSIGNED_BYTE, null);
      for (const unit of [8, 9]) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.texImage3D(
          gl.TEXTURE_3D,
          0,
          gl.RG8,
          width / 2,
          width / 2,
          layers / 2,
          0,
          gl.RG,
          gl.UNSIGNED_BYTE,
          null
        );
      }
      planes.forEach((list) => list.forEach((fb) => gl.deleteFramebuffer(fb)));
      planes.clear();
      gl.activeTexture(gl.TEXTURE7);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, sea, sea, 0, gl.RG, gl.UNSIGNED_BYTE, null);
    }
    const u = shader.uniforms;
    gl.useProgram(shader.program);
    gl.uniform3fv(u.sun, sun);
    if (customSun) {
      if (!planes.size) {
        allocatePlanes(depth, layers);
        allocatePlanes(filtered, layers / 2);
        allocatePlanes(scratch, layers / 2);
      }
      const slices = planes.get(depth);
      gl.viewport(0, 0, width, width);
      gl.uniform1f(u.extent, width);
      gl.uniform1f(u.strideMeters, layers === 64 ? 38 : layers === 48 ? 56 : 95);
      for (let i = 0; i < layers; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, slices[i]);
        gl.uniform1f(u.altitude, (4096 * (i + 0.5)) / layers);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.viewport(0, 0, width / 2, width / 2);
      gl.useProgram(blur.program);
      const b = blur.uniforms;
      gl.uniform1f(b.extent, width / 2);
      for (let axis = -1; axis < 3; axis++) {
        gl.uniform1i(b.filterSource, axis === -1 ? 6 : axis % 2 === 0 ? 9 : 8);
        gl.uniform1i(b.axis, axis);
        const target = planes.get(axis % 2 === 0 ? filtered : scratch);
        for (let i = 0; i < layers / 2; i++) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, target[i]);
          gl.uniform1f(b.slice, ((i + 0.5) * 2) / layers);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
      }
      gl.useProgram(shader.program);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, sea, sea);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, water, 0);
    gl.uniform1f(u.extent, sea);
    gl.uniform1f(u.strideMeters, layers === 64 ? 32 : layers === 48 ? 44 : 80);
    gl.uniform1f(u.altitude, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE7);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
}

const rad = Math.PI / 180;
export function basis({ yaw, pitch, fov }) {
  const a = yaw * rad,
    b = pitch * rad;
  const f = 0.5 / Math.tan(fov * rad * 0.5);
  return [
    Math.cos(a),
    0,
    -Math.sin(a),
    -Math.sin(a) * Math.sin(b),
    Math.cos(b),
    -Math.cos(a) * Math.sin(b),
    f * Math.sin(a) * Math.cos(b),
    f * Math.sin(b),
    f * Math.cos(a) * Math.cos(b),
  ];
}
// Project a world-space light direction onto the film. The third basis
// vector includes the focal length, unlike the two unit image axes.
export function projectLight(camera, sun, aspect) {
  const dot = (i, v) => camera[i] * v[0] + camera[i + 1] * v[1] + camera[i + 2] * v[2];
  const z = dot(6, sun);
  if (z <= 0) return [-1, -1];
  const scale = (camera[6] ** 2 + camera[7] ** 2 + camera[8] ** 2) / z;
  return [0.5 + (scale * dot(0, sun)) / aspect, 0.5 + scale * dot(3, sun)];
}

export const sunlight = [
  [-0.72, 0.57, Math.sqrt(1 - 0.72 ** 2 - 0.57 ** 2)],
  [0.13, 0.185, Math.sqrt(1 - 0.13 ** 2 - 0.185 ** 2)],
];

export async function createRenderer(canvas, offline = false) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!gl || gl.getParameter(gl.MAX_3D_TEXTURE_SIZE) < 384)
    throw new Error('This flight needs WebGL 2 with 384³ textures.');
  const shaders = Promise.all(
    ['cloud', 'network', 'finish', 'sun', 'blur'].map(async (name) =>
      (await fetchChecked(assetUrl('shaders/' + name + '.glsl'))).text()
    )
  );
  const fields = Promise.all([
    volume(gl, 'cloud', 0, 384, 128, 384),
    volume(gl, 'detail', 1, 96, 96, 96, false, true),
    volume(gl, 'probes0', 2, 192, 64, 192, true),
    volume(gl, 'probes1', 2, 192, 64, 192, true),
    volume(gl, 'shape', 10, 192, 64, 192, true),
  ]);
  const [cloud, network, finish, shadow, blur] = await shaders;
  const source = cloud.replace('// NETWORK', network);
  const defines = offline ? '#define REFERENCE\n#define NEURAL' : '#define NEURAL';
  const neural = program(gl, source.replace('#version 300 es', '#version 300 es\n' + defines));
  const direct = program(gl, source);
  const output = program(gl, finish);
  const noise = new Uint8Array(256 * 256);
  let seed = 11456;
  for (let i = 0; i < noise.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    noise[i] = seed >>> 24;
  }
  setupTexture(gl, gl.TEXTURE_2D, 3, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noise);
  const [, , day, evening] = await fields;
  const updateLight = createSunMaps(gl, program(gl, shadow), program(gl, blur));
  // Keep bright glints and the running average in floating point where available.
  const half =
    gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const targets = [0, 1].map(() => ({
    buffer: gl.createFramebuffer(),
    texture: setupTexture(gl, gl.TEXTURE_2D, 4, gl.CLAMP_TO_EDGE),
  }));
  let width = 0,
    height = 0,
    last = null,
    count = 0;
  function resize(w, h) {
    if (w === width && h === height) return;
    width = w;
    height = h;
    last = null;
    gl.activeTexture(gl.TEXTURE4);
    for (const target of targets) {
      gl.bindTexture(gl.TEXTURE_2D, target.texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        half ? gl.RGBA16F : gl.RGBA8,
        w,
        h,
        0,
        gl.RGBA,
        half ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
        null
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.texture, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw new Error('Could not allocate render targets.');
    }
  }
  function draw(
    pose,
    {
      split = 0,
      time = 0,
      step = 0.53,
      reset = false,
      still = false,
      reference = 0,
      resolve = true,
    } = {}
  ) {
    const { origin, dusk = 0 } = pose;
    const camera = basis(pose);
    const sun = pose.sun ?? sunlight[dusk];
    const customSun = !!pose.sun;
    updateLight(sun, customSun, step);
    if (reset || dusk !== last?.dusk) last = null;
    if (!last) count = 0;
    const prev = last ?? { origin, camera, split };
    const pass = split === 1 ? direct : neural;
    gl.useProgram(pass.program);
    gl.viewport(0, 0, width, height);
    const write = targets[count % 2],
      read = targets[1 - (count % 2)];
    gl.bindFramebuffer(gl.FRAMEBUFFER, write.buffer);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_3D, dusk ? evening : day);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, read.texture);
    const u = pass.uniforms;
    if (offline && u.reference) gl.uniform1i(u.reference, reference);
    gl.uniform2f(u.resolution, width, height);
    gl.uniformMatrix3fv(u.camera, false, camera);
    gl.uniformMatrix3fv(u.previousCamera, false, prev.camera);
    gl.uniform3fv(u.origin, origin);
    gl.uniform3fv(u.previousOrigin, prev.origin);
    gl.uniform3fv(u.sun, sun);
    gl.uniform1i(u.customSun, customSun);
    gl.uniform1f(u.warmth, pose.warmth ?? dusk);
    gl.uniform1f(u.dusk, dusk);
    gl.uniform1f(u.time, time);
    gl.uniform1f(u.split, split);
    gl.uniform1f(u.oldSplit, prev.split);
    gl.uniform1f(u.stepScale, step);
    gl.uniform1f(u.jitter, (count * 0.61803398875) % 1);
    gl.uniform2f(
      u.offset,
      (((count + 0.5) * 0.754877666) % 1) - 0.5,
      (((count + 0.5) * 0.569840296) % 1) - 0.5
    );
    gl.uniform1f(u.reuse, Math.min(count / (count + 1), still ? 0.96 : pose.movingSun ? 0.68 : 0.76));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (resolve) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.useProgram(output.program);
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, write.texture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1f(output.uniforms.warmth, pose.warmth ?? dusk);
      const light =
        dusk && (pose.warmth ?? dusk) < 1 ? projectLight(camera, sun, width / height) : [-1, -1];
      gl.uniform2fv(output.uniforms.sunCenter, light);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(output.uniforms.displaySize, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    last = { origin, camera, dusk, split };
    count++;
  }
  return { gl, draw, resize };
}
