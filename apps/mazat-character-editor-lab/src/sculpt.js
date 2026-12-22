import { Matrix3, Matrix4, Quaternion, Vector3 } from "three";
import { stream, syncBounds } from "./fit.js";
import { setNodeTranslation } from "./safe-keys.js";
import { sculptSettings } from "./physiques.js";

const bell = (d, w) => Math.exp(-(d * d) / (w * w));
function smooth(x, a, b) {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// In a deep hip bend the front hem needs to travel with the thighs. Stock
// skirts are weighted mostly to the pelvis here. Keep the waistband, seams,
// sleeve ends and bones outside the hip/leg group on their original weights.
export function fitDrape(model, sculpted) {
  const { doc } = model;
  const body = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
  const skin = doc.skins[body.skin];
  const joint = (k) =>
    skin.joints.indexOf(doc.extensions.VRMC_vrm.humanoid.humanBones[k].node);
  const pelvis = joint("hips"),
    left = joint("leftUpperLeg"),
    right = joint("rightUpperLeg");
  if (Math.min(pelvis, left, right) < 0) return;
  const target = [pelvis, left, right];
  const bind = bindMatrices(model, skin);
  const pivot = new Vector3().setFromMatrixPosition(
    new Matrix4().fromArray(bind, 16 * left).invert(),
  );
  const parts = doc.meshes[body.mesh].primitives;
  const panel = parts
    .map((p) => doc.materials[p.material].extras?.mazatFabric)
    .find((info) => info?.skirt);
  for (const p of parts) {
    const info = doc.materials[p.material].extras?.mazatFabric;
    const slot = info?.slot;
    const cuffs = slot === "Bottoms" && info.cuffs;
    // A long shirt overlapping a skirt must follow the same thigh blend.
    // Otherwise its centre pulls inward as the legs cross in the idle pose.
    const drape = slot === "Tops" ? panel : info;
    const skirt = !!drape?.skirt;
    const flared = skirt && drape.flared;
    const longPleats = drape?.longPleats;
    const bellPanel = drape?.bell;
    if (
      !skirt &&
      !cuffs &&
      !(sculpted && (slot === "Tops" || slot === "Onepiece"))
    )
      continue;
    const a = p.attributes,
      pos = stream(model, a.POSITION),
      weights = stream(model, a.WEIGHTS_0),
      joints = stream(model, a.JOINTS_0);
    for (const i of new Set(stream(model, p.indices))) {
      const x = pos[3 * i] / pivot.x,
        y = pos[3 * i + 1] / pivot.y,
        z = pos[3 * i + 2] / pivot.x;
      if (
        y < (cuffs || longPleats ? 0.45 : 0.57) ||
        y > 1.108 ||
        (!bellPanel && !cuffs && z <= 0) ||
        (!bellPanel && Math.abs(x) > 2.8)
      )
        continue;
      const j = 4 * i;
      if (!target.includes(joints[j])) continue;
      // Cuffs follow their own thigh around the entire leg opening.
      const front = bellPanel
        ? 1
        : cuffs
          ? smooth(y, 0.45, 0.555)
          : smooth(z, 0.04, 0.88) *
            smooth(Math.abs(x), 2.8, 1.65) *
            (longPleats ? smooth(y, 0.45, 0.62) : smooth(y, 0.57, 0.75));

      // Bell skirts span both legs with wide panels. Let the lace and
      // lining swing together instead of pulling them onto separate thighs.
      const lower = flared || bellPanel ? 0 : smooth(y, 0.92, 0.77);
      const flex = cuffs
        ? smooth(y, 1.04, 0.89)
        : skirt
          ? (bellPanel ? 0.21 : 0.52 + 0.48 * lower) * smooth(y, 1.08, 0.79)
          : smooth(y, 1.112, 0.899);
      const side =
        0.5 +
        0.5 *
          Math.tanh(
            x *
              (bellPanel
                ? 0.27
                : cuffs
                  ? 6 + 30 * smooth(y, 0.875, 0.78)
                  : longPleats
                    ? 1.14
                    : skirt
                      ? 0.72 + 1.05 * lower
                      : 1.77),
          );
      const mix = [1 - flex, flex * side, flex * (1 - side)];
      // A regular distribution across adjacent columns avoids a sharp
      // kink at the centre of a skirt when the legs move independently.
      let extra = 0,
        remaining = 0;
      for (let k = j; k < j + 4; k++) {
        const index = target.indexOf(joints[k]);
        if (index < 0 && weights[k] > remaining) {
          extra = joints[k];
          remaining = weights[k];
        }
      }
      const blend = front * smooth(y, 1.108, 1.019);
      if (!blend) continue;
      const old = target.map((joint) => {
        let sum = 0;
        for (let k = j; k < j + 4; k++)
          if (joints[k] === joint) sum += weights[k];
        return sum;
      });
      const total = old[0] + old[1] + old[2] + remaining;
      if (total < 0.995) continue;
      joints.set([...target, extra], j);
      weights.set(
        [
          ...mix.map((v, k) => v * blend + (old[k] * (1 - blend)) / total),
          (remaining * (1 - blend)) / total,
        ],
        j,
      );
    }
  }
}

export function bindMatrices(model, skin) {
  const a = model.doc.accessors[skin.inverseBindMatrices],
    v = model.doc.bufferViews[a.bufferView];
  return new Float32Array(
    model.binary.buffer,
    model.binary.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0),
    16 * a.count,
  );
}

export const pivots = [
  "leftUpperArm",
  "rightUpperArm",
  "leftUpperLeg",
  "rightUpperLeg",
];
// Save only the streams this operation changes, never a second copy of textures.
// Restore those exact streams before every drag to prevent cumulative drift.
export function sculptSource(model) {
  const { doc } = model;
  const mesh =
    doc.meshes[doc.nodes.find((n) => n.name === "Body" && n.mesh != null).mesh];
  const ids = new Set(
    mesh.primitives.flatMap(({ attributes: a }) => [a.POSITION, a.NORMAL]),
  );
  return {
    buffers: Array.from(ids, (id) => [id, stream(model, id).slice()]),
    joints: pivots.map(
      (k) =>
        doc.nodes[doc.extensions.VRMC_vrm.humanoid.humanBones[k].node]
          .translation,
    ),
    binds: doc.skins.map((s) => bindMatrices(model, s).slice()),
  };
}
export function resculpt(model, source, body, settings) {
  const { doc } = model;
  for (const [id, data] of source.buffers) stream(model, id).set(data);
  pivots.forEach(
    (k, i) =>
      (doc.nodes[
        doc.extensions.VRMC_vrm.humanoid.humanBones[k].node
      ].translation = source.joints[i]),
  );
  doc.skins.forEach((s, i) => bindMatrices(model, s).set(source.binds[i]));
  sculpt(model, body, settings);
}

// Resolve the rig's T-pose, including the clavicles' original rotations.
// The skin, attachments and every inverse bind must see the same joint move.
function frame(model) {
  const { doc } = model;
  const bones = doc.extensions.VRMC_vrm.humanoid.humanBones;
  const world = [],
    parent = [];
  function walk(i, p) {
    const n = doc.nodes[i];
    const mat = new Matrix4().compose(
      new Vector3(...(n.translation ?? [0, 0, 0])),
      new Quaternion(...(n.rotation ?? [0, 0, 0, 1])),
      new Vector3(...(n.scale ?? [1, 1, 1])),
    );
    parent[i] = p;
    world[i] = p == null ? mat : mat.premultiply(world[p]);
    for (const child of n.children ?? []) walk(child, i);
  }
  for (const i of doc.scenes[doc.scene ?? 0].nodes) walk(i, null);
  const at = (key) =>
    new Vector3().setFromMatrixPosition(world[bones[key].node]);
  function shift(shoulder, leg) {
    const moved = new Set();
    function move(i, dx) {
      moved.add(i);
      world[i].elements[12] += dx;
      for (const child of doc.nodes[i].children ?? []) move(child, dx);
    }
    for (const side of ["left", "right"])
      for (const [key, dx] of [
        ["UpperArm", shoulder],
        ["UpperLeg", leg],
      ]) {
        if (!dx) continue;
        const i = bones[side + key].node;
        move(i, Math.sign(world[i].elements[12]) * dx);
        setNodeTranslation(
          doc,
          i,
          at(side + key)
            .applyMatrix4(world[parent[i]].clone().invert())
            .toArray(),
        );
      }
    for (const skin of doc.skins) {
      const matrices = bindMatrices(model, skin);
      skin.joints.forEach((i, j) => {
        if (moved.has(i))
          world[i]
            .clone()
            .invert()
            .toArray(matrices, 16 * j);
      });
    }
  }
  return {
    arm: at("leftUpperArm"),
    elbow: at("leftLowerArm"),
    wrist: at("leftHand"),
    hip: at("leftUpperLeg"),
    knee: at("leftLowerLeg"),
    shift,
  };
}

// Smooth volumes in the fitted rig's bind space. Distances are in metres.
// Positive and negative ranges are asymmetric to preserve joint thickness.
function field(rig, male, values) {
  const v = (k, lo = 1) => {
    const t = (values[k] ?? 0) / 100;
    return t < 0 ? t * lo : t;
  };
  const width = v("frame", 0.49) * (male ? 0.046 : 0.03);
  const delts = v("delts", 0.38),
    arms = v("arms", 0.42),
    forearms = v("forearms", 0.5),
    neck = v("neck", 0.48);
  const ribs = v("ribs", 0.59),
    back = v("back", 0.52),
    waist = v("waist", 0.68);
  const chest = v("chest", 0.48),
    bust = v("bust", 0.75),
    lift = v("lift"),
    split = v("separation");
  const hips = v("hips", 0.65),
    seat = v("seat", 0.68),
    thighs = v("thighs", 0.67),
    calves = v("calves", 0.66);
  const definition = v("definition");
  const stance = 0.009 * hips + 0.005 * thighs;
  const { arm, elbow, wrist, hip, knee } = rig;
  const scale = arm.y / 0.94;
  const shoulder = width + (male ? 0.007 : 0.004) * delts;
  rig.shift(shoulder, stance);
  return function warp(x, y, z, slot, out) {
    const sign = Math.sign(x),
      a = Math.abs(x),
      t = y / scale,
      u = a / scale;
    let X = a,
      Y = y,
      Z = z;
    const fabric =
      slot === "Tops" || slot === "Outerwear" || slot === "Onepiece";
    if (t < 0.84) {
      // Shift the leg axes with the pelvis, then build the quads and calves
      // around those axes. Preserve the inner seam, ankle and shoe shape.
      const side = smooth(a, 0, 0.117);
      const leg = (y - knee.y) / (hip.y - knee.y);
      const outer = bell(leg - 0.58, 0.49),
        quad = bell(leg - 0.61, 0.39);
      const calf = bell(y / knee.y - 0.7, 0.185),
        kneeBand = bell(leg, 0.34);
      const pelvis = bell(t - 0.623, 0.087),
        glute = bell(t - 0.657, 0.059);
      const step = stance * smooth(a, 0, 0.053) * smooth(t, 0.766, 0.62);
      const inside = bell(a - 0.032, 0.031) * smooth(a, 0, 0.029);
      const trunk = smooth(t, 0.817, 0.735);
      X +=
        step +
        trunk *
          (side *
            ((male ? 0.021 : 0.026) * hips * pelvis +
              0.019 * thighs * outer +
              0.004 * (calves + thighs) * kneeBand) -
            inside * 0.008 * thighs * quad +
            calves * calf * (a - hip.x) * 0.26);
      Z +=
        trunk *
        ((z - 0.003) * (0.08 * hips * pelvis + 0.211 * thighs * quad) +
          (z + 0.004) * 0.245 * calves * calf -
          0.034 * seat * glute * smooth(z, 0.023, -0.081) +
          0.006 * thighs * quad * smooth(z, 0.024, 0.072));
      if (slot === "Skirt") {
        // A continuous panel spans both legs. Distribute added width
        // across the full panel to preserve the spacing of the pleats.
        const width =
          stance * smooth(t, 0.766, 0.62) +
          trunk *
            ((male ? 0.021 : 0.026) * hips * pelvis +
              0.019 * thighs * outer +
              0.004 * (calves + thighs) * kneeBand);
        X = a + width * Math.min(1.2, a / 0.158);
      }
      if (slot === "Tops") {
        // The hem rotates about a different joint than the waistband. Leave
        // additional space over the front of the hip when the thigh flexes.
        const hem =
          Math.max(0, hips, thighs, seat) *
          bell(t - 0.624, 0.045) *
          smooth(a, 0.24, 0.17);
        X += 0.003 * side * hem;
        Y +=
          0.012 *
          Math.max(0, thighs) *
          bell(t - 0.687, 0.042) *
          smooth(z, 0.028, 0.091);
        Z +=
          hem *
          (0.017 * smooth(z, -0.01, 0.08) - 0.004 * smooth(z, 0.01, -0.08));
      }
      if (slot === "Bottoms" || slot === "Onepiece") {
        const ease = Math.max(0, hips, thighs, seat);
        X += 0.003 * ease * side * bell(t - 0.593, 0.072);
        Z += 0.002 * ease * bell(t - 0.64, 0.077) * Math.tanh(z / 0.067);
      }
    }
    if (t > 0.625 && t < 1.05) {
      const core = 1 - smooth(u, male ? 0.098 : 0.085, male ? 0.168 : 0.143);
      const side = smooth(a, 0, 0.122);
      const mid = bell(t - 0.773, 0.047),
        rib = bell(t - 0.854, 0.057);
      const lat = bell(t - 0.857, 0.068);
      const trunk = 1 - smooth(t, 0.95, 0.997);
      const taper = core * trunk * smooth(t, 0.625, 0.7);
      const pit = smooth(t, 0.844, 0.918) * smooth(u, 0.06, 0.122);
      const front = smooth(z, 0.006, 0.087);
      X +=
        taper *
        side *
        (1 - 0.73 * pit) *
        (0.028 * waist * mid + 0.022 * ribs * rib + 0.024 * back * lat);
      Z +=
        taper *
        ((z - 0.033) * (0.205 * waist * mid + 0.105 * ribs * rib) +
          0.023 * back * lat * (smooth(z, -0.09, 0.01) - 1));
      if (male) {
        // Broad chest planes with a soft lower edge and central sternum.
        const pec =
          bell(a - 0.079, 0.113) *
          smooth(t, 0.833, 0.865) *
          smooth(t, 0.95, 0.892);
        const crease = smooth(a, 0.002, 0.033);
        const muscle = taper * front;
        X += taper * side * chest * 0.009 * bell(t - 0.811, 0.046);
        const depth = chest * pec * (0.016 + 0.006 * crease);
        Z += muscle * depth;
        X += taper * side * chest * bell(t - 0.89, 0.049) * 0.006;
        const cuts = (fabric ? 0.22 : 1) * definition * muscle;
        Z +=
          cuts *
          (0.004 * pec * crease -
            0.0028 * bell(t - 0.853, 0.014) * bell(a - 0.078, 0.06) +
            bell(t - 0.797, 0.055) *
              (0.0022 * Math.cos((t - 0.798) * 182) * bell(a - 0.04, 0.036) -
                0.002 * bell(a, 0.014)));
      } else {
        // Widen and lift the volume as well as changing projection. Keep
        // the sternum continuous and ease back to the rib cage underneath.
        const dome =
          bell(t - 0.86, 0.052) *
          bell(a - 0.057, 0.084) *
          smooth(z, 0.007, 0.114) *
          taper;
        const spread = smooth(a, 0, 0.051);
        X += dome * spread * (0.015 * bust + 0.011 * split);
        Y += dome * (0.015 * lift + (0.012 * bust * (t - 0.86)) / 0.033);
        Z +=
          dome *
          (0.038 * bust +
            (0.006 * lift * (t - 0.858)) / 0.039 +
            (0.006 * split * (a - 0.055)) / 0.05);
      }
      const collar =
        smooth(t, 0.878, 0.951) * smooth(t, 1.012, 0.963) * bell(a, 0.081);
      X += a * 0.47 * neck * collar;
      Z += (z + 0.025) * 0.24 * neck * collar;
      Y +=
        0.027 * neck * bell(a - 0.078, 0.054) * bell(t - 0.956, 0.036) * trunk;
    }
    if (t > 0.695 && a > 0.04) {
      // The back of the skull is part of the body mesh. End the shoulder
      // translation at the neck so the skin cannot overtake the hair cap.
      const high = smooth(t, 0.747, 0.941) * smooth(t, 1.042, 0.985);
      const clavicle = smooth(a, 0.04, arm.x + 0.018);
      X += shoulder * clavicle * high;
      if (male)
        X -= 0.009 * chest * bell(t - 0.867, 0.036) * bell(a - 0.144, 0.052);
      const h = (a - arm.x) / (elbow.x - arm.x),
        f = (a - elbow.x) / (wrist.x - elbow.x);
      const mask =
        smooth(h, -0.23, 0.113) *
        smooth(t, 0.78, 0.897) *
        smooth(f, 1.16, 0.89);
      if (mask) {
        // Round deltoid cap, tapered biceps, low triceps and extensor mass.
        // The elbow and wrist stay narrow, even for the heaviest physique.
        const dy = y - (arm.y - 0.005),
          dz = z - (arm.z + 0.006 - 0.01 * smooth(h, 0.54, 1));
        const cap = bell(h - 0.133, 0.257) * delts;
        const flex = bell(h - 0.541, 0.271),
          tri = bell(h - 0.465, 0.395);
        const elbowBand = bell(h - 0.96, 0.279);
        const fore = bell(f - 0.31, 0.376);
        const size = male ? 1 : 0.77;
        const amount = mask * size;
        const muscle = arms * (0.503 * flex + 0.185 * tri + 0.184 * elbowBand);
        const extensor =
          forearms * (0.213 * fore + 0.142 * bell(f - 0.71, 0.49));
        Y +=
          amount *
          (dy * (0.626 * cap + muscle + extensor) +
            0.012 * cap +
            0.001 * forearms * fore);
        Z +=
          amount *
          (dz * (0.5 * cap + 0.99 * muscle + extensor) +
            arms * (0.005 * flex - 0.004 * tri));
      }
    }
    out.set(sign * X, Y, Z);
  };
}

export function sculpt(model, body, settings) {
  const { doc } = model;
  const { values } = sculptSettings(body, settings);
  const warp = field(frame(model), body === "Male", values);
  const node = doc.nodes.find((n) => n.name === "Body" && n.mesh != null);
  const seen = new Map();
  const point = new Vector3(),
    dx = new Vector3(),
    dy = new Vector3(),
    dz = new Vector3(),
    normal = new Vector3(),
    jac = new Matrix3();
  const h = 0.00002;
  for (const p of doc.meshes[node.mesh].primitives) {
    const mat = doc.materials[p.material];
    if (/_HairBack_/.test(mat.name)) continue;
    const slot = mat.extras?.mazatFabric?.skirt
      ? "Skirt"
      : mat.extras?.mazatFabric?.slot;
    const id = p.attributes.POSITION;
    const pos = stream(model, id),
      norm = stream(model, p.attributes.NORMAL);
    if (!seen.has(id)) seen.set(id, new Uint8Array(pos.length / 3));
    const visited = seen.get(id);
    for (const j of stream(model, p.indices)) {
      if (visited[j]) continue;
      visited[j] = 1;
      const i = 3 * j,
        x = pos[i],
        y = pos[i + 1],
        z = pos[i + 2];
      warp(x, y, z, slot, point);
      // Inverse transpose of the local differential keeps smooth normals
      // and deliberate toon shading splits across material and UV seams.
      warp(x + h, y, z, slot, dx);
      warp(x, y + h, z, slot, dy);
      warp(x, y, z + h, slot, dz);
      dx.sub(point);
      dy.sub(point);
      dz.sub(point);
      jac
        .set(dx.x, dy.x, dz.x, dx.y, dy.y, dz.y, dx.z, dy.z, dz.z)
        .multiplyScalar(1 / h);
      normal
        .fromArray(norm, i)
        .applyMatrix3(jac.invert().transpose())
        .normalize()
        .toArray(norm, i);
      point.toArray(pos, i);
    }
  }
  for (const id of seen.keys())
    syncBounds(doc.accessors[id], stream(model, id));
  doc.asset.extras = { ...doc.asset.extras, mazatBuild: "Sculpt" };
}
