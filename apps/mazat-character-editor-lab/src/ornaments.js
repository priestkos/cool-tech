import { enabled, earDefaults } from "./traits.js";
import * as T from "three";
import { encode } from "fast-png";
const { sqrt, sin, cos, PI, abs, pow, exp } = Math,
  tau = 2 * PI;
const V = (...a) => new T.Vector3(...a);
const mix = (a, b, k) =>
  a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(k, 1)));
const rgb = (h) => h.match(/../g).map((x) => parseInt(x, 16));
export function accessories({ doc, wig, accessor, textures, p, rig, color }) {
  const male = rig === "Rimor" || rig === "Tio",
    scale = male ? 1.14 : 1;
  const hair = doc.nodes.find((n) => n.name === "Hair" && n.mesh != null);
  const head = doc.skins[hair.skin].joints.indexOf(
    doc.extensions.VRMC_vrm.humanoid.humanBones.head.node,
  );
  const acc = (a, n) =>
    accessor(
      a,
      n === 1 ? "SCALAR" : "VEC" + n,
      a instanceof Uint16Array ? 5123 : 5126,
    );
  let P = [],
    U = [],
    I = [];
  function flush(material) {
    const count = P.length / 3,
      joints = new Uint16Array(count * 4),
      weights = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      joints[i * 4] = head;
      weights[i * 4] = 1;
    }
    let g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    wig.push({
      material,
      indices: acc(new Uint16Array(I), 1),
      attributes: {
        POSITION: acc(g.attributes.position.array, 3),
        NORMAL: acc(g.attributes.normal.array, 3),
        TEXCOORD_0: acc(new Float32Array(U), 2),
        JOINTS_0: acc(joints, 4),
        WEIGHTS_0: acc(weights, 4),
      },
    });
    P = [];
    U = [];
    I = [];
  }
  function surface(n, m, fn, flip = false, wrap = false) {
    let start = P.length / 3;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i < (wrap ? n : n + 1); i++) {
        const [v, x, y] = fn(i / n, j / m, i, j);
        P.push(...v.toArray());
        U.push(x, y);
        if (j > 0 && (wrap || i < n)) {
          const a = P.length / 3 - 1 - (wrap ? n : n + 1),
            b = wrap && i === n - 1 ? a + 1 - n : a + 1,
            c = a + (wrap ? n : n + 1),
            d = b + (wrap ? n : n + 1);
          I.push(...(flip ? [a, c, b, c, d, b] : [a, b, c, c, b, d]));
        }
      }
  }
  function material(name, w, shade, paint) {
    const m = {
      name,
      extras: { ornament: true, beard: name.includes("Whiskers") },
      doubleSided: true,
      alphaMode: "OPAQUE",
      pbrMetallicRoughness: {
        baseColorTexture: { index: 0 },
        baseColorFactor: [1, 1, 1, 1],
        metallicFactor: 0,
        roughnessFactor: 0.94,
      },
      extensions: {
        KHR_materials_unlit: {},
        VRMC_materials_mtoon: {
          specVersion: "1.0",
          shadeMultiplyTexture: { index: 0 },
          shadeColorFactor: shade,
          shadingShiftFactor: -0.08,
          shadingToonyFactor: 0.96,
          giEqualizationFactor: 0.9,
          outlineWidthMode: "worldCoordinates",
          outlineWidthFactor: w,
          outlineColorFactor: [0.045, 0.012, 0.005],
          outlineLightingMixFactor: 0.1,
        },
      },
    };
    const k = doc.materials.push(m) - 1;
    const size = name.includes("ears") ? 256 : 64,
      data = new Uint8Array(size * size * 3);
    for (let j = 0; j < size; j++)
      for (let i = 0; i < size; i++)
        data.set(
          paint(i / size, j / size).map((v) => Math.round(v)),
          (j * size + i) * 3,
        );
    textures.set(k, encode({ data, width: size, height: size, channels: 3 }));
    return k;
  }
  if (enabled(p.ears)) {
    // Preserve the painted contrast of each region and the original
    // palette when the corresponding channel has no override.
    const tone = (key) => {
      const value = p.earColors?.[key];
      if (!value || value.toLowerCase() === earDefaults[key]) return (c) => c;
      const target = rgb(value.slice(1));
      const pivot = rgb(earDefaults[key].slice(1))[0];
      return (c) =>
        target.map((v) =>
          c[0] <= pivot
            ? (v * c[0]) / pivot
            : v + ((255 - v) * (c[0] - pivot)) / (255 - pivot),
        );
    };
    const fur = tone("primary"),
      inner = tone("secondary"),
      tuft = tone("tertiary");
    const ear = material(
      "Mazat · " + p.ears + " ears",
      0.00087,
      [0.65, 0.53, 0.56],
      (u, v) => {
        const t = 1 - (v - 0.04) / 0.92;
        if (u > 0.5)
          return fur(
            mix(
              [159, 85, 48],
              [55, 29, 24],
              0.43 + 0.29 * t + (t > 0.78 ? 0.71 : 0),
            ),
          );
        const x = (u - 0.25) / 0.21,
          r = abs(x);
        let col = fur(mix([194, 115, 64], [106, 58, 36], 0.2 + 0.62 * t));
        if (r > 0.84 || t > 0.8 + 0.055 * x - 0.06 * r)
          col = fur(mix([55, 31, 25], [119, 70, 40], (1 - t) * 0.8));
        if (r < 0.76 && t < 0.785 - 0.31 * r * r)
          col = inner(mix([240, 167, 116], [113, 53, 39], t * 0.96));
        if (abs(r - 0.748) < 0.027 && t < 0.75) col = fur([70, 37, 24]);
        const wave = 0.072 * sin(t * 56 + x * 3) + 0.045 * sin(t * 103 - x * 5);
        if (
          t < 0.703 - 0.45 * r + wave * 0.61 &&
          r < 0.64 + 0.048 * sin(t * 69)
        )
          col = tuft(
            mix(
              [255, 231, 182],
              [255, 246, 218],
              0.8 - 0.48 * r - 0.27 * sin(32 * t + 8 * x),
            ),
          );
        if (t < 0.1 + 0.05 * sin(x * 11) && r < 0.72) col = fur([208, 131, 77]);
        return col;
      },
    );
    for (let s of [-1, 1]) {
      const [slope, length, width] = {
        deer: [0.61, 0.124, 0.033],
        rabbit: [0.21, 0.177, 0.026],
        horse: [0.36, 0.104, 0.025],
        cat: [0.39, 0.109, 0.042],
        dog: [0, 0, 0.038],
      }[p.ears];
      const ax = V(slope * s, 1, -0.07).normalize(),
        base = V(
          (p.ears === "cat" ? 0.038 : 0.051) * s,
          p.ears === "cat" ? 1.477 : 1.506,
          -0.021,
        );
      const side = V(1, -slope * s, -0.18 * s).normalize(),
        forward = side.clone().cross(ax).normalize();
      // Sweep the floppy ear around the bend. Both faces share the rim
      // and turn together, so the outer fur stays on the outside.
      const drop =
        p.ears === "dog" &&
        new T.CubicBezierCurve3(
          V(0.043 * s, 1.51, -0.02),
          V(0.123 * s, 1.588, 0.007),
          V(0.111 * s, 1.49, 0.024),
          V(0.107 * s, 1.412, 0.048),
        );
      for (let back of [false, true])
        surface(
          18,
          29,
          (u, t) => {
            const x = 2 * u - 1,
              w =
                width *
                  (p.ears === "cat"
                    ? pow(1 - t, 0.84)
                    : p.ears === "dog"
                      ? pow(sin((0.08 + 0.92 * t) * PI), 0.46)
                      : pow(
                          sin((0.045 + 0.955 * t) * PI),
                          p.ears === "rabbit" ? 0.56 : 0.77,
                        ) *
                        (1.17 - 0.46 * t)) +
                0.0002;
            const depth = back
              ? -0.63 * sqrt(1 - x * x)
              : (0.53 * exp(-(((abs(x) - 0.8) / 0.195) ** 2)) -
                  0.035 * (1 - x * x)) *
                (1 - abs(x) ** 20);
            let v = base
              .clone()
              .addScaledVector(ax, length * t)
              .addScaledVector(side, x * w + 0.004 * s * sin(t * PI))
              .addScaledVector(forward, w * depth);
            if (drop) {
              const tangent = drop.getTangent(t);
              const across = V(-1.55 * t, 0, s)
                .projectOnPlane(tangent)
                .normalize();
              const outward = across.clone().cross(tangent).normalize();
              v = drop
                .getPoint(t)
                .addScaledVector(across, x * w)
                .addScaledVector(
                  outward,
                  w *
                    (back
                      ? -0.41 * sqrt(1 - x * x)
                      : 0.22 * sqrt(1 - x * x) + depth * 0.33),
                );
            }
            v.y = (male ? 1.527 : 1.311) + (v.y - 1.311) * scale;
            v.x *= scale;
            v.z *= scale;
            // The exposed side of a folded dog ear is the fur side.
            const outer = drop ? !back : back;
            return [v, (outer ? 0.75 : 0.25) + 0.21 * x, 0.96 - 0.92 * t];
          },
          back,
        );
    }
    flush(ear);
  }
  if (enabled(p.earrings)) {
    const gold = material(
      "Mazat · Gold",
      0.00024,
      [0.68, 0.42, 0.25],
      (u, v) =>
        sin((u + v) * 15) > 0.76
          ? [255, 251, 193]
          : sin(v * 9) < -0.24
            ? [204, 119, 35]
            : [255, 198, 79],
    );
    for (const side of [-1, 1]) {
      const origin = V(
        side * (male ? 0.085 : 0.082),
        male ? 1.594 : 1.368,
        male ? -0.023 : -0.032,
      );
      surface(
        20,
        12,
        (u, v) => [
          V(
            cos(tau * u) * sin(PI * v),
            -cos(PI * v),
            sin(tau * u) * sin(PI * v),
          )
            .multiplyScalar(0.0041 * scale)
            .add(origin),
          u,
          v,
        ],
        true,
        true,
      );
      if (p.earrings !== "stud") {
        const radius = (p.earrings === "large" ? 0.018 : 0.009) * scale;
        surface(
          36,
          10,
          (u, v) => {
            const r = radius + 0.00145 * scale * cos(v * tau);
            return [
              V(
                0.84 * sin(u * tau) * r,
                cos(u * tau) * r - radius,
                0.54 * side * sin(u * tau) * r + 0.0016 * sin(v * tau),
              ).add(origin),
              u,
              v,
            ];
          },
          true,
          true,
        );
      }
    }
    flush(gold);
  }
  const kind = p.facialHair;
  if (!["thick", "handlebar", "medium", "full"].includes(kind)) return;
  const c = rgb((color || "#342427").slice(1));
  const mat = material(
    "Mazat · Whiskers",
    0.00042,
    [0.68, 0.55, 0.55],
    (u, v) =>
      mix(
        c,
        [18, 10, 20],
        0.07 + 0.14 * v + (sin(u * 41 + v) > 0.74 ? 0.12 : 0),
      ),
  );
  const mouth = male ? 1.561 : 1.34;
  const point = (x, y, z) =>
    V(x * (male ? 1.06 : 1), mouth + y * scale, z + (male ? 0.005 : 0.001));
  for (const sign of [-1, 1]) {
    const curl = kind === "handlebar";
    const path = new T.CatmullRomCurve3(
      (curl
        ? [
            [0, 0.006, 0.066],
            [0.012, 0.006, 0.066],
            [0.025, 0.002, 0.062],
            [0.032, 0.007, 0.055],
            [0.029, 0.012, 0.055],
            [0.026, 0.01, 0.056],
          ]
        : [
            [0, 0.006, 0.066],
            [0.011, 0.006, 0.065],
            [0.019, 0.004, 0.062],
            [0.026, -0.001, 0.056],
          ]
      ).map(([x, y, z]) => point(sign * x, y, z)),
    );
    surface(
      12,
      36,
      (u, t) => {
        const r =
          (curl ? 0.0041 : 0.0049) *
            (0.6 + 0.51 * sin(t * PI)) *
            (1 - t ** (curl ? 2 : 6)) +
          0.00006;
        const b = path
          .getTangent(t)
          .cross(V(0, 0, 1))
          .normalize();
        return [
          path
            .getPoint(t)
            .addScaledVector(b, r * cos(tau * u))
            .addScaledVector(V(0, 0, 1), r * sin(tau * u)),
          u,
          t,
        ];
      },
      false,
      true,
    );
    if (kind !== "medium" && kind !== "full") continue;
    const full = kind === "full";
    const contour = new T.CatmullRomCurve3(
      [
        [0, -0.012, 0.065],
        [0.017, -0.014, 0.062],
        [0.035, -0.008, 0.055],
        [0.048, 0.001, 0.045],
        [0.062, 0.018, 0.03],
        [0.073, 0.035, -0.009],
      ].map(([x, y, z]) => point(sign * x, y, z)),
    );
    // Run one continuous strip from inside the cheek, over the jaw and
    // back under the chin. Ease the rear edge into the sideburn too.
    surface(
      68,
      21,
      (x, y, i, j) => {
        const u = Math.min(i / 64, 1);
        const v = Math.min(1, Math.max(0, (j - 2) / 14));
        const fringe =
          (full ? 1 : 0.72) * (1 - u ** 3) *
          (0.005 * abs(sin(PI * 9 * u)) + 0.002 * abs(sin(PI * 15 * u)));
        const end = point(
          sign * (0.073 * u + 0.005 * sin(PI * u)),
          -(full ? 0.084 : 0.049) + (full ? 0.079 : 0.051) * u ** 1.65 + fringe,
          (full ? 0.052 : 0.043) * (1 - u * u) - 0.015 * u * u,
        );
        const b = contour.getPoint(u).lerp(end, v);
        b.z += sin(v * PI) * 0.012 * (1 - u) + 0.001 * sin(42 * u) + 0.006 * u;
        b.x += sign * 0.009 * sin(PI * v) * u;
        b.x *= 1 - 0.12 * u ** 9 * v ** 3;
        if (j < 2) {
          const root = (2 - j) / 2;
          b.x *= 1 - 0.32 * root;
          b.z -= 0.022 * root;
        } else if (j > 16) {
          b.lerp(point(sign * 0.035 * u, -0.014, -0.016), (j - 16) / 5);
        }
        if (i > 64) {
          const root = (i - 64) / 4;
          b.x *= 1 - 0.48 * root;
          b.z -= 0.004 * sin(root * PI);
        }
        return [b, u, v];
      },
      sign > 0,
    );
  }
  flush(mat);
}
