// A small reader for binary glTF: triangles, base colour, skins and animations. No Draco, no KTX: those files are named in the error.
import { color, m4, mix, quat } from '../core/math.js';
import { smoothNormals } from './geometry.js';

const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export async function readGLB(data) {
  const view = new DataView(data);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('living-materials: this is not a .glb file (binary glTF).');
  let json = null, bin = null;
  for (let at = 12; at < view.byteLength;) {
    const length = view.getUint32(at, true), type = view.getUint32(at + 4, true);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(data, at + 8, length)));
    else if (type === 0x004e4942) bin = data.slice(at + 8, at + 8 + length);
    at += 8 + length;
  }
  const bad = (json.extensionsRequired || []).filter((e) => /draco|meshopt|basisu/i.test(e));
  if (bad.length) throw new Error(`living-materials: this .glb is compressed with ${bad.join(', ')}, which is not supported. Export it without compression.`);

  const accessor = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = WIDTH[a.type], T = TYPES[a.componentType], bytes = T.BYTES_PER_ELEMENT;
    const start = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || n * bytes, out = new Float32Array(a.count * n);
    const read = new DataView(bin), get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    const scale = a.normalized ? 1 / { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 1;
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = read[get](start + k * stride + c * bytes, true) * scale;
    return out;
  };
  const images = new Map();
  const image = async (texture) => {
    if (!images.has(texture)) images.set(texture, (async () => {
      const def = json.images[json.textures[texture].source];
      if (def.bufferView === undefined) return null;
      const v = json.bufferViews[def.bufferView], bitmap = await createImageBitmap(new Blob([new Uint8Array(bin, v.byteOffset || 0, v.byteLength)], { type: def.mimeType }));
      const w = Math.min(512, bitmap.width), h = Math.min(512, bitmap.height), g = new OffscreenCanvas(w, h).getContext('2d');
      g.drawImage(bitmap, 0, 0, w, h);
      return g.getImageData(0, 0, w, h);
    })());
    return images.get(texture);
  };

  const local = json.nodes.map((n) => (n.matrix ? { matrix: new Float32Array(n.matrix) } : { t: n.translation || [0, 0, 0], r: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1] }));
  const toMatrix = (l) => l.matrix || m4.compose(l.t, l.r, l.s);
  const parent = new Int32Array(json.nodes.length).fill(-1);
  json.nodes.forEach((n, i) => (n.children || []).forEach((c) => { parent[c] = i; }));
  const world = (pose) => {
    const out = [], get = (i) => out[i] || (out[i] = parent[i] < 0 ? toMatrix(pose[i]) : m4.mul(get(parent[i]), toMatrix(pose[i])));
    json.nodes.forEach((_, i) => get(i));
    return out;
  };
  const rest = world(local), meshes = [], skin = json.skins?.[0];
  for (let i = 0; i < json.nodes.length; i++) {
    const node = json.nodes[i];
    if (node.mesh === undefined) continue;
    const skinned = node.skin === 0 && skin;
    for (const part of json.meshes[node.mesh].primitives) {
      if ((part.mode ?? 4) !== 4) continue;
      const A = part.attributes, positions = accessor(A.POSITION), n = positions.length / 3;
      const mesh = { positions, uvs: A.TEXCOORD_0 !== undefined ? accessor(A.TEXCOORD_0) : new Float32Array(n * 2), flow: new Float32Array(n * 3), indices: part.indices !== undefined ? Uint32Array.from(accessor(part.indices)) : Uint32Array.from({ length: n }, (_, k) => k) };
      mesh.normals = A.NORMAL !== undefined ? accessor(A.NORMAL) : null;
      const material = json.materials?.[part.material]?.pbrMetallicRoughness || {}, base = material.baseColorFactor || [1, 1, 1, 1];
      const map = material.baseColorTexture ? await image(material.baseColorTexture.index) : null, vertexColor = A.COLOR_0 !== undefined ? accessor(A.COLOR_0) : null, vw = vertexColor ? vertexColor.length / n : 0;
      mesh.colors = new Float32Array(n * 4);
      for (let k = 0; k < n; k++) {
        let c = [base[0], base[1], base[2]];
        if (map) {
          const u = mesh.uvs[k * 2] - Math.floor(mesh.uvs[k * 2]), v = mesh.uvs[k * 2 + 1] - Math.floor(mesh.uvs[k * 2 + 1]), o = (Math.min(map.height - 1, Math.floor(v * map.height)) * map.width + Math.min(map.width - 1, Math.floor(u * map.width))) * 4;
          c = color(`rgb(${map.data[o]},${map.data[o + 1]},${map.data[o + 2]})`).map((x, q) => x * c[q]);
        }
        if (vertexColor) c = c.map((x, q) => x * vertexColor[k * vw + q]);
        mesh.colors.set([...c, material.baseColorFactor || map || vertexColor ? 1 : 0], k * 4); // a file without colours leaves them to the material
      }
      const M = skinned ? m4.identity() : rest[i];
      for (let k = 0; k < n; k++) {
        positions.set(m4.point(M, positions.subarray(k * 3, k * 3 + 3)), k * 3);
        if (mesh.normals) {
          const d = m4.dir(M, mesh.normals.subarray(k * 3, k * 3 + 3)), l = Math.hypot(...d) || 1;
          mesh.normals.set(d.map((x) => x / l), k * 3);
        }
        mesh.flow.set([0, -1, 0], k * 3);
      }
      if (skinned && A.JOINTS_0 !== undefined) {
        // two strongest bones per vertex
        const J = accessor(A.JOINTS_0), Wt = accessor(A.WEIGHTS_0);
        mesh.joints = new Uint8Array(n * 4);
        mesh.weights = new Float32Array(n * 4);
        for (let k = 0; k < n; k++) {
          const order = [0, 1, 2, 3].sort((a, b) => Wt[k * 4 + b] - Wt[k * 4 + a]), total = order.reduce((q, c) => q + Wt[k * 4 + c], 0) || 1;
          order.forEach((c, q) => {
            mesh.joints[k * 4 + q] = J[k * 4 + c];
            mesh.weights[k * 4 + q] = Wt[k * 4 + c] / total;
          });
        }
      }
      if (!mesh.normals) mesh.normals = smoothNormals(mesh);
      meshes.push(mesh);
    }
  }
  if (!meshes.length) throw new Error('living-materials: this .glb has no triangles.');
  const clips = (json.animations || []).map((a, i) => {
    const tracks = a.channels.filter((c) => c.target.node !== undefined && c.target.path !== 'weights').map((c) => {
      const s = a.samplers[c.sampler];
      return { node: c.target.node, path: c.target.path, times: accessor(s.input), values: accessor(s.output), mode: s.interpolation || 'LINEAR' };
    });
    return { name: a.name || `clip${i}`, duration: Math.max(...tracks.map((t) => t.times.at(-1))), tracks };
  });
  const rig = skin ? { joints: skin.joints, inverse: skin.inverseBindMatrices !== undefined ? accessor(skin.inverseBindMatrices) : null } : null;

  /** Bone matrices of a clip at a time, in the space of the mesh. */
  const pose = (clip, time) => {
    const now = local.map((l) => ({ ...l }));
    if (clip) for (const t of clip.tracks) {
      const T = t.times, w = t.path === 'rotation' ? 4 : 3, x = clip.duration ? time % clip.duration : 0;
      let i = 0;
      while (i < T.length - 2 && T[i + 1] < x) i++;
      const k = T.length < 2 || t.mode === 'STEP' ? 0 : Math.min(1, Math.max(0, (x - T[i]) / (T[i + 1] - T[i] || 1))), cubic = t.mode === 'CUBICSPLINE';
      const key = (n) => Array.from(t.values.subarray((cubic ? n * 3 + 1 : n) * w, (cubic ? n * 3 + 1 : n) * w + w)), a = key(i), b = key(Math.min(T.length - 1, i + 1));
      const v = w === 4 ? quat.slerp(a, b, k) : a.map((q, c) => mix(q, b[c], k)), l = now[t.node];
      if (t.path === 'rotation') l.r = v;
      else if (t.path === 'translation') l.t = v;
      else l.s = v;
    }
    const W = world(now), out = new Float32Array(rig.joints.length * 16);
    rig.joints.forEach((j, i) => out.set(rig.inverse ? m4.mul(W[j], rig.inverse.subarray(i * 16, i * 16 + 16)) : W[j], i * 16));
    return out;
  };
  return { meshes, clips, pose: rig ? pose : null, bones: rig ? rig.joints.length : 0 };
}
