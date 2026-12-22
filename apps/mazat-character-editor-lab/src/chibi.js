import { Matrix4, Quaternion, Vector3 } from "three";
import { bell, bounds, stream, syncBounds } from "./fit.js";
import { setNodeTranslation } from "./safe-keys.js";

const mix = (a, b, t) => a + (b - a) * t;
function smooth(x, a, b) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Make one continuous mapping of the T-pose. Apply it to the clothes,
// including their hidden parts, and the underlying skin in the same space.
export function proportions(model, values = {}) {
  const scalp = bounds(model, /_HairBack_/),
    iris = bounds(model, /_EyeIris_/);
  const s = 1.31 / scalp.min[1],
    headScale = 0.292 / (scalp.max[1] - scalp.min[1]);
  const chin = 0.914,
    eyeY = (iris.min[1] + iris.max[1]) / 2;
  const eyeX = iris.max[0] * 0.72;
  const eyeStretch = Math.max(
    0.59,
    Math.min(0.94, 0.052 / ((iris.max[1] - iris.min[1]) * headScale) - 0.62),
  );
  const jawWidth = 0.102 + (values.jaw || 0) * 0.000075;
  const jawY = 0.908 - (values.chin || 0) * 0.000095;
  // Wrap the lower face around a continuous oval. Keep the eye surfaces
  // and the inside of the mouth separate from the outer shell.
  function roundJaw(x, y, z) {
    const dx = x / jawWidth,
      dy = (y - 0.992) / (0.992 - jawY),
      dz = (z - 0.031) / 0.081;
    const r = Math.hypot(dx, dy, dz);
    const bridge = 1 - smooth(Math.abs(x), 0.011, 0.037);
    const cheek =
      smooth(Math.abs(x), 0.072, 0.102) * (1 - smooth(z, 0.048, 0.078));
    const falloff = Math.max(bridge, cheek * 0.91);
    const influence =
      (1 - smooth(y, 0.947 + 0.022 * falloff, 1.005 + 0.011 * falloff)) *
      smooth(z, -0.045, 0.015) *
      smooth(r, 0.55, 0.89);
    const k = 1 + influence * 0.975 * (1 / Math.max(0.65, r) - 1);
    const depth =
      (values.nose || 0) *
      0.00006 *
      bell(x, 0, 0.015) *
      bell(y, 0.974, 0.018) *
      smooth(z, 0.055, 0.09);
    return [x * k, 0.992 + (y - 0.992) * k, 0.031 + (z - 0.031) * k + depth];
  }
  const pivot = (scalp.min[2] + scalp.max[2]) / 2;
  function head(x, y, z, face = false) {
    const dy = (y - scalp.min[1]) * headScale;
    // Keep the roots on the dome, easing long hair back toward waist height.
    const tail = Math.max(0, -dy);
    const t = tail / (tail + 0.082);
    const f = headScale * (1.1 - 0.23 * t);
    let X = x * f,
      Y = chin + dy + tail * t * 0.47,
      Z = -0.021 + (z - pivot) * f;
    if (face) {
      const u = Math.abs(x) - eyeX,
        v = y - eyeY;
      const front = smooth(z, -0.008, 0.035);
      const cheek = bell(dy, 0.048, 0.069) * front;
      const eye =
        bell(u, 0, 0.039) *
        bell(v, 0, 0.041) *
        front *
        smooth(Math.abs(x), 0, 0.017);
      X +=
        x * headScale * 0.052 * cheek +
        Math.sign(x) * headScale * eye * (u * 0.235 + 0.002);
      Y +=
        headScale *
        (eye * v * eyeStretch - 0.014 * front * bell(v, 0.014, 0.045));
      // Blend the jaw into the cheeks while keeping the mouth clear of the collar.
      const lower = (1 - smooth(dy, 0.045, 0.099)) * smooth(Z, -0.06, 0.012);
      Y = mix(Y, 0.936 + (dy - 0.04) * 1.02, lower);
      X *= 1 + 0.35 * bell(X, 0, 0.037) * bell(dy, 0.04, 0.022) * front;
      const smile = Math.min(1, Math.abs(X) / 0.032);
      Y += 0.008 * front * bell(dy, 0.04, 0.019) * smile ** 1.7;
      Z -= 0.02 * bell(x, 0, 0.017) * bell(dy, 0.072, 0.022) * front;
      return roundJaw(X, Y, Z);
    }
    return [X, Y, Z];
  }
  function body(x0, y0, z0, skin = false) {
    const x = x0 * s,
      y = y0 * s,
      z = z0 * s,
      ax = Math.abs(x);
    const arm = smooth(ax, 0.119, 0.244) * smooth(y, 0.98, 1.18);
    const foot = 1 - smooth(y, 0.13, 0.265);
    const waist = bell(y, 1.0, 0.153);
    const shoulder = bell(y, 1.234, 0.128);
    const forearm = Math.max(0, ax - 0.146);
    const hand = smooth(ax, 0.438, 0.538);
    const X =
      Math.sign(x) *
      (ax * (0.804 + 0.074 * waist + 0.018 * shoulder) -
        forearm * 0.183 * arm +
        hand * 0.4 * Math.max(0, ax - 0.5) +
        foot * (ax - 0.054) * 0.49 * smooth(ax, 0, 0.05));
    // Spread the change in scale up the shin so ankle cuffs never fold back.
    const Y =
      y * 0.681 +
      0.022 * smooth(y, 0.88, 1.3) +
      y * 0.39 * (1 - smooth(y, 0.093, 0.32)) +
      arm * (y - 1.23) * (0.34 + 0.31 * hand);
    const Z =
      z * (0.82 + foot * 0.4 + 0.055 * waist + arm * 0.2 + hand * 0.26) -
      0.043 * bell(y, 1.15, 0.093) * smooth(z, 0.018, 0.143) * (1 - arm);
    // The back of the skull and the neck are part of the body primitive.
    // Keep the visible neck slim until it reaches the underside of the head.
    const top = skin ? smooth(y, 1.315, 1.37) : 0;
    if (top === 0) return [X, Y, Z];
    const h = head(x0, y0, z0);
    return [mix(X, h[0], top), mix(Y, h[1], top), mix(Z, h[2], top)];
  }
  return { head, body, headScale, s };
}

// Relocate joints in world space, then recover parent-local translations
// through the original rotations. Preserve the VRM humanoid and skin weights.
function retarget(model, map) {
  const { doc, binary } = model;
  const vrm = doc.extensions.VRMC_vrm;
  const bones = vrm.humanoid.humanBones;
  const world = [],
    isHead = new Set();
  function visit(i, parent, head) {
    const n = doc.nodes[i];
    head ||= i === bones.head.node;
    if (head) isHead.add(i);
    const local = new Matrix4().compose(
      new Vector3(...(n.translation ?? [0, 0, 0])),
      new Quaternion(...(n.rotation ?? [0, 0, 0, 1])),
      new Vector3(...(n.scale ?? [1, 1, 1])),
    );
    const old = parent.clone().multiply(local);
    const [x, y, z] = old.elements.slice(12, 15);
    const next = head
      ? map.head(
          x,
          y,
          z,
          i === bones.leftEye?.node || i === bones.rightEye?.node,
        )
      : map.body(x, y, z);
    world[i] = old.clone().setPosition(...next);
    for (const c of n.children ?? []) visit(c, old, head);
  }
  for (const root of doc.scenes[doc.scene ?? 0].nodes)
    visit(root, new Matrix4(), false);
  for (const [i, n] of doc.nodes.entries()) {
    if (!world[i]) continue;
    if (n.children?.length) {
      const inverse = world[i].clone().invert();
      for (const c of n.children)
        setNodeTranslation(
          doc,
          c,
          new Vector3()
            .setFromMatrixPosition(world[c])
            .applyMatrix4(inverse)
            .toArray(),
        );
    }
  }
  for (const i of doc.scenes[doc.scene ?? 0].nodes)
    setNodeTranslation(doc, i, world[i].elements.slice(12, 15));
  for (const skin of doc.skins) {
    const a = doc.accessors[skin.inverseBindMatrices],
      v = doc.bufferViews[a.bufferView];
    const data = new Float32Array(
      binary.buffer,
      binary.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0),
      a.count * 16,
    );
    skin.joints.forEach((i, j) =>
      world[i]
        .clone()
        .invert()
        .toArray(data, j * 16),
    );
  }
  const spring = doc.extensions.VRMC_springBone;
  const scale = (i) => (isHead.has(i) ? map.headScale : map.s * 0.78);
  for (const collider of spring?.colliders ?? []) {
    const shape = collider.shape.sphere ?? collider.shape.capsule;
    const k = scale(collider.node);
    for (const field of ["offset", "tail"])
      if (shape[field]) shape[field] = shape[field].map((v) => v * k);
    if (shape.radius) shape.radius *= k;
  }
  for (const group of spring?.springs ?? [])
    for (const j of group.joints) if (j.hitRadius) j.hitRadius *= scale(j.node);
  if (vrm.lookAt?.offsetFromHeadBone)
    vrm.lookAt.offsetFromHeadBone = vrm.lookAt.offsetFromHeadBone.map(
      (v) => v * map.headScale,
    );
}

// Record the shared cut before jaw sliders and the two different head and
// torso mappings separate it. UV islands have distinct vertex indices.
export function neckSeam(model) {
  const { doc } = model,
    face = [],
    neck = [],
    scalp = bounds(model, /_HairBack_/);
  for (const mesh of doc.meshes)
    for (const p of mesh.primitives) {
      const name = doc.materials[p.material].name;
      const list = /_Face_\d+_SKIN/.test(name)
        ? face
        : /_Body_\d+_SKIN|_HairBack_/.test(name)
          ? neck
          : null;
      if (!list) continue;
      const pos = stream(model, p.attributes.POSITION);
      // Ignore UV splits by keying half-edges on position. Only move the
      // open border, never interior vertices close to the seam.
      const indices = stream(model, p.indices),
        keys = new Map(),
        edges = new Map();
      for (const i of new Set(indices)) {
        const y = pos[3 * i + 1];
        if (
          y > scalp.min[1] - 0.015 &&
          y < scalp.min[1] + 0.09 &&
          pos[3 * i + 2] < 0.032
        )
          keys.set(
            i,
            Array.from(pos.subarray(3 * i, 3 * i + 3), (v) =>
              Math.round(v * 100000),
            ).join(),
          );
      }
      for (let i = 0; i < indices.length; i += 3)
        for (let j = 0; j < 3; j++) {
          const a = keys.get(indices[i + j]),
            b = keys.get(indices[i + ((j + 1) % 3)]);
          if (!a || !b || a === b) continue;
          const edge = a < b ? a + ";" + b : b + ";" + a;
          if (edges.has(edge)) edges.delete(edge);
          else edges.set(edge, [a, b]);
        }
      const border = new Set([...edges.values()].flat());
      for (const [i, key] of keys) {
        if (!border.has(key)) continue;
        const v = pos.subarray(i * 3, i * 3 + 3);
        if (
          v[1] > scalp.min[1] - 0.005 &&
          v[1] < scalp.min[1] + 0.076 &&
          v[2] < 0.023
        )
          list.push(v);
      }
    }
  const pairs = [];
  for (const a of neck) {
    let best = 0.0038 ** 2,
      b;
    for (const v of face) {
      const d = (v[0] - a[0]) ** 2 + (v[1] - a[1]) ** 2 + (v[2] - a[2]) ** 2;
      if (d < best) {
        b = v;
        best = d;
      }
    }
    if (b) pairs.push([a, b]);
  }
  return () => {
    for (const [a, b] of pairs) a.set(b);
  };
}
export function chibi(model, values) {
  const map = proportions(model, values),
    { doc } = model;
  retarget(model, map);
  // Studio shares one vertex stream across material partitions. The scalp
  // follows the hair, while the back of the neck blends into the new skull.
  const seen = new Set();
  for (const node of doc.nodes.filter((n) => n.mesh !== undefined)) {
    const mesh = doc.meshes[node.mesh];
    const scalp = new Set(),
      skin = new Set();
    for (const p of mesh.primitives) {
      const name = doc.materials[p.material].name;
      const ids = /_HairBack_/.test(name)
        ? scalp
        : /_Body_\d+_SKIN/.test(name)
          ? skin
          : null;
      if (ids)
        for (const i of stream(model, p.indices))
          ids.add(p.attributes.POSITION + ":" + i);
    }
    for (const p of mesh.primitives) {
      const a = p.attributes.POSITION;
      if (seen.has(a)) continue;
      seen.add(a);
      const pos = stream(model, a),
        face =
          node.name === "Face" || !!doc.materials[p.material].extras?.beard;
      const targets = (p.targets ?? []).map((t) => stream(model, t.POSITION));
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i],
          y = pos[i + 1],
          z = pos[i + 2],
          id = a + ":" + i / 3;
        const v =
          face || node.name === "Hair" || scalp.has(id)
            ? map.head(x, y, z, face)
            : map.body(x, y, z, skin.has(id));
        // Transform expression endpoints, including blinks and vowels,
        // instead of applying the old face deltas to the larger eyes.
        for (const d of targets) {
          if (!d[i] && !d[i + 1] && !d[i + 2]) continue;
          const tip = map.head(x + d[i], y + d[i + 1], z + d[i + 2], true);
          for (let k = 0; k < 3; k++) d[i + k] = tip[k] - v[k];
        }
        pos.set(v, i);
      }
      syncBounds(doc.accessors[a], pos);
      for (const [i, t] of (p.targets ?? []).entries())
        syncBounds(doc.accessors[t.POSITION], targets[i]);
    }
    // Soften the old chin crease in MToon without changing the eyelids,
    // inner mouth or any other material sharing the face vertex stream.
    if (node.name === "Face") {
      const part = mesh.primitives.find((q) =>
        /_Face_\d+_SKIN/.test(doc.materials[q.material].name),
      );
      const pos = stream(model, part.attributes.POSITION);
      const normals = stream(model, part.attributes.NORMAL);
      const normal = new Vector3();
      for (const j of new Set(stream(model, part.indices))) {
        const i = 3 * j;
        const weight =
          (1 - smooth(pos[i + 1], 0.965, 1.01)) *
          smooth(pos[i + 2], 0.008, 0.064);
        if (!weight) continue;
        normal.fromArray(normals, i);
        normal.y *= 1 - 0.7 * weight;
        normal.z += 0.52 * weight;
        normal.normalize().toArray(normals, i);
      }
    }
  }
  doc.asset.extras = { ...doc.asset.extras, mazatBuild: "Chibi" };
}
