// A binary glTF 2.0 file from baked meshes: ordinary triangles, normals, colours and physically based materials that other programs understand.
import { bakeMeshes } from './bake.js';

const FLOAT = 5126, U32 = 5125, U16 = 5123, I8 = 5120, ARRAY = 34962, ELEMENT = 34963;
const round = (x, d = 4) => +x.toFixed(d), clean = (a) => a.map((x) => round(x));

/** RGBA pixels (one word each) as an image file. */
async function image(words, width, height, { type, opaque }) {
  const c = new OffscreenCanvas(width, height), bytes = new Uint8ClampedArray(words.buffer.slice(0));
  if (opaque) for (let i = 3; i < bytes.length; i += 4) bytes[i] = 255;
  c.getContext('2d', { colorSpace: 'srgb' }).putImageData(new ImageData(bytes, width, height), 0, 0);
  return new Uint8Array(await (await c.convertToBlob({ type: opaque ? type : 'image/png', quality: 0.92 })).arrayBuffer());
}

/** One glTF material and the names of the extensions it needs. */
function material(name, look, textures) {
  const ext = {}, { glass } = look, factor = (x) => round(Math.min(1, Math.max(0, x)));
  if (glass) {
    ext.KHR_materials_transmission = { transmissionFactor: factor(glass.transmission ?? 1) };
    ext.KHR_materials_volume = { thicknessFactor: round(look.thickness * (glass.thickness ?? 0.5)), ...(glass.attenuation ? { attenuationColor: clean(glass.attenuation.color), attenuationDistance: round(glass.attenuation.distance) } : {}) };
    if (glass.dispersion) ext.KHR_materials_dispersion = { dispersion: round(glass.dispersion) };
  }
  if (glass?.ior) ext.KHR_materials_ior = { ior: round(glass.ior, 3) };
  if (look.coat > 0.03) ext.KHR_materials_clearcoat = { clearcoatFactor: factor(look.coat), clearcoatRoughnessFactor: factor(look.coatRough) };
  const film = glass?.film ?? look.film, depth = glass?.filmDepth ?? look.filmDepth;
  if (film > 0.02) ext.KHR_materials_iridescence = { iridescenceFactor: factor(film), iridescenceIor: 1.35, iridescenceThicknessMinimum: round(depth, 1), iridescenceThicknessMaximum: round(depth, 1) };
  if (Math.max(...look.sheen) > 0.03) ext.KHR_materials_sheen = { sheenColorFactor: look.sheen.map(factor), sheenRoughnessFactor: 0.5 };
  if (look.strength > 1.001) ext.KHR_materials_emissive_strength = { emissiveStrength: round(look.strength) };
  const glows = Math.max(...look.glow) > 0.004 && look.strength > 0.004;
  return {
    name,
    pbrMetallicRoughness: textures ? { baseColorTexture: { index: textures[0] }, metallicRoughnessTexture: { index: textures[1] } } : { metallicFactor: factor(look.metal), roughnessFactor: factor(look.rough) },
    ...(textures ? { occlusionTexture: { index: textures[1], strength: 0.6 } } : {}),
    ...(glows ? { emissiveFactor: textures ? [1, 1, 1].map((x) => factor(x * Math.min(1, look.strength))) : look.glow.map(factor), ...(textures ? { emissiveTexture: { index: textures[2] } } : {}) } : {}),
    ...(look.mask ? { alphaMode: 'MASK', alphaCutoff: 0.5 } : {}),
    ...(look.twoSided ? { doubleSided: true } : {}),
    ...(Object.keys(ext).length ? { extensions: ext } : {}),
  };
}

/** Collects binary data and the tables that describe it. */
class Buffers {
  views = [];
  accessors = [];
  chunks = [];
  length = 0;

  view(array, target, stride) {
    const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength), pad = (4 - (bytes.length % 4)) % 4;
    this.views.push({ buffer: 0, byteOffset: this.length, byteLength: bytes.length, ...(stride ? { byteStride: stride } : {}), ...(target ? { target } : {}) });
    this.chunks.push(bytes, new Uint8Array(pad));
    this.length += bytes.length + pad;
    return this.views.length - 1;
  }

  add(array, type, componentType, count, { target = ARRAY, stride, ...extra } = {}) {
    this.accessors.push({ bufferView: this.view(array, target, stride), componentType, count, type, ...extra });
    return this.accessors.length - 1;
  }
}

/** Whole numbers instead of floats: smaller, for programs that know KHR_mesh_quantization. */
function pack(array, width, Type, scale, stride) {
  const n = array.length / width, out = new Type((n * stride) / Type.BYTES_PER_ELEMENT), step = stride / Type.BYTES_PER_ELEMENT;
  for (let i = 0; i < n; i++) for (let c = 0; c < width; c++) out[i * step + c] = Math.round(array[i * width + c] * scale);
  return out;
}

const extent = (p) => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < p.length; k++) {
    if (p[k] < min[k % 3]) min[k % 3] = p[k];
    if (p[k] > max[k % 3]) max[k % 3] = p[k];
  }
  return { min, max };
};

/** Write baked parts as one .glb. */
export async function writeGLB(parts, { compact = false, imageType = 'image/png', extras } = {}) {
  const B = new Buffers(), materials = [], images = [], textures = [], meshes = [], nodes = [], used = new Set(), required = new Set();
  for (const part of parts) {
    const n = part.position.length / 3, box = extent(part.position), size = Math.max(...box.max.map((x, c) => x - box.min[c])) || 1, attributes = {}, node = { name: part.name, mesh: meshes.length };
    if (compact) {
      // positions as 16 bit steps inside the bounding cube; the node puts them back
      const q = new Float32Array(part.position.length);
      for (let i = 0; i < q.length; i++) q[i] = (part.position[i] - box.min[i % 3]) / size;
      const packed = pack(q, 3, Uint16Array, 65535, 8), e = extent(q);
      attributes.POSITION = B.add(packed, 'VEC3', U16, n, { stride: 8, normalized: true, min: e.min.map((x) => Math.round(x * 65535)), max: e.max.map((x) => Math.round(x * 65535)) });
      attributes.NORMAL = B.add(pack(part.normal, 3, Int8Array, 127, 4), 'VEC3', I8, n, { stride: 4, normalized: true });
      Object.assign(node, { translation: box.min, scale: [size, size, size] });
      required.add('KHR_mesh_quantization');
    } else {
      attributes.POSITION = B.add(part.position, 'VEC3', FLOAT, n, box);
      attributes.NORMAL = B.add(part.normal, 'VEC3', FLOAT, n);
    }
    if (part.color) attributes.COLOR_0 = B.add(pack(part.color, 3, Uint16Array, 65535, 8), 'VEC3', U16, n, { stride: 8, normalized: true }); // linear light needs 16 bits, or dark colours fall into steps
    if (part.uv) attributes.TEXCOORD_0 = B.add(part.uv, 'VEC2', FLOAT, n);
    let maps = null;
    if (part.atlas) {
      const { width, height, images: pictures, mask, glow } = part.atlas;
      maps = [];
      for (const [k, words] of pictures.entries()) {
        if (k === 2 && glow <= 0.004) {
          maps.push(undefined);
          continue;
        }
        const opaque = !(k === 0 && mask), bytes = await image(words, width, height, { type: imageType, opaque });
        images.push({ name: `${part.name} ${['colour', 'occlusion roughness metal', 'light'][k]}`, mimeType: opaque ? imageType : 'image/png', bufferView: B.view(bytes) });
        textures.push({ sampler: part.atlas.plan ? 1 : 0, source: images.length - 1 });
        maps.push(textures.length - 1);
      }
    }
    const primitives = part.groups.map(({ index, look }, g) => {
      const m = material(part.groups.length > 1 ? `${part.name} ${g + 1}` : part.name, look, maps);
      Object.keys(m.extensions || {}).forEach((k) => used.add(k));
      const small = n <= 65535, list = small ? Uint16Array.from(index) : index;
      return { attributes, indices: B.add(list, 'SCALAR', small ? U16 : U32, list.length, { target: ELEMENT }), material: materials.push(m) - 1 };
    });
    meshes.push({ name: part.name, primitives });
    nodes.push(node);
  }
  required.forEach((k) => used.add(k));
  const json = {
    asset: { version: '2.0', generator: 'living-materials', ...(extras ? { extras } : {}) }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials, accessors: B.accessors, bufferViews: B.views, buffers: [{ byteLength: B.length }],
    ...(images.length ? { images, textures, samplers: [{ magFilter: 9729, minFilter: 9729, wrapS: 33071, wrapT: 33071 }, ...(textures.some((t) => t.sampler) ? [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }] : [])] } : {}), // no mipmaps where every triangle has a place of its own: they would mix strangers
    ...(used.size ? { extensionsUsed: [...used] } : {}), ...(required.size ? { extensionsRequired: [...required] } : {}),
  };
  let text = JSON.stringify(json);
  const encoder = new TextEncoder();
  let head = encoder.encode(text);
  if (head.length % 4) head = encoder.encode((text += ' '.repeat(4 - (head.length % 4))));
  const total = 28 + head.length + B.length, front = new DataView(new ArrayBuffer(20)), middle = new DataView(new ArrayBuffer(8));
  [0x46546c67, 2, total, head.length, 0x4e4f534a].forEach((x, i) => front.setUint32(i * 4, x, true));
  middle.setUint32(0, B.length, true);
  middle.setUint32(4, 0x004e4942, true);
  return new Blob([front.buffer, head, middle.buffer, ...B.chunks], { type: 'model/gltf-binary' });
}

/**
 * Everything the objects show now as a .glb file.
 * @param {any} stage
 * @param {any[]} [objects] default: every visible object
 * @param {object} [options]
 * @param {'vertex'|'texture'} [options.color] 'vertex': one colour per vertex, small and works everywhere. 'texture': colour, roughness, metal, occlusion and light baked per texel
 * @param {number} [options.textureSize] largest edge of a texture per part, default 2048
 * @param {'auto'|0|1|2} [options.lod] which unit mesh; 'auto' takes the finest that fits the budget
 * @param {number} [options.maxTriangles] default 1.5 million @param {number} [options.maxBytes] size of the file, default 64 MB
 * @param {boolean} [options.compact] 16 and 8 bit numbers (KHR_mesh_quantization): a quarter to a third smaller
 * @param {string} [options.imageType] 'image/png' or 'image/jpeg' @param {number} [options.volumeResolution] grid for liquids, default 112
 * @returns {Promise<Blob & {stats: object}>} stats: triangles, vertices, materials, bytes, level of detail and units per part, notes
 */
export async function exportGLB(stage, objects = stage.objects.filter((o) => o.visible), options = {}) {
  const { maxBytes = 64e6, compact = false, imageType = 'image/png' } = options;
  if (!objects.length) throw new Error('living-materials: there is nothing on the stage to export.');
  let room = maxBytes, textureSize = options.textureSize || 2048, blob, stats;
  for (let round_ = 0; round_ < 5; round_++) {
    const baked = await bakeMeshes(stage, objects, { ...options, maxBytes: room, textureSize, bytesPerVertex: compact ? 20 : 32, bytesPerTriangle: 12 });
    if (!baked.parts.length) throw new Error('living-materials: there is no geometry to export. Nothing has grown yet, or only light effects are visible.');
    blob = await writeGLB(baked.parts, { compact, imageType });
    stats = { ...baked.stats, bytes: blob.size };
    if (blob.size <= maxBytes) break;
    room *= (maxBytes / blob.size) * 0.92; // estimates were too low: be stricter
    if (options.color === 'texture') textureSize = Math.max(256, Math.floor(textureSize * Math.sqrt(maxBytes / blob.size) * 0.95));
  }
  if (blob.size > maxBytes) stats.notes.push(`The file has ${blob.size} bytes, more than the ${maxBytes} asked for: the form itself has that many triangles.`);
  return Object.assign(blob, { stats });
}
