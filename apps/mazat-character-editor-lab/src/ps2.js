import { decode, encode, convertIndexedToRgb } from "fast-png";
import { bounds, stream, syncBounds } from "./fit.js";
import { readAvatar, packAvatar, replaceTextures } from "./avatar.js";
import { mobileAvatar, downsample } from "./mobile.js";
import { setAccessorProp } from "./safe-keys.js";
import { bakeOcclusion } from "./ps2-occlusion.js";

const gauss = (x, y, w, h) => Math.exp(-((x / w) ** 2 + (y / h) ** 2));

const exp = (a, w) => Math.exp(-((a / w) ** 2));
function facePoint(x, y, z) {
  const ax = Math.abs(x),
    dir = Math.sign(x);
  const front = Math.min(1, Math.max(0, (z - 0.009) / 0.026));
  const eye = exp(ax - 0.034, 0.027) * exp(y - 1.393, 0.026) * front;
  const lips = exp(x, 0.022) * exp(y - 1.342, 0.012) * front;
  const lower = exp(y - 1.346, 0.032) * front;
  const nose = exp(x, 0.009) * front;
  return [
    x +
      dir * eye * (-0.0018 - 0.115 * (ax - 0.033)) +
      x * lips * 0.17 +
      dir * 0.0022 * lower * exp(ax - 0.042, 0.021),
    y +
      eye * (-0.045 * (y - 1.393) + 0.0011) +
      lips * ((y - 1.342) * 0.22 - 0.00045) -
      0.0014 * lower * exp(x, 0.016),
    z +
      front *
        (0.006 * exp(x, 0.011) * exp(y - 1.379, 0.016) +
          0.0027 * exp(ax - 0.008, 0.005) * exp(y - 1.36, 0.006)) -
      0.0019 * eye +
      0.003 * lips -
      0.001 * nose * exp(y - 1.364, 0.005),
  ];
}

// Work in a local face frame for each rig, and carry the deformation through
// the endpoints of the blendshapes so the lids and mouth still meet.
function planes(model) {
  const { doc } = model,
    eyes = bounds(model, /_EyeIris_/),
    skull = bounds(model, /_Face_\d+_SKIN/);
  if (!eyes || !skull) return;
  const cy = (eyes.max[1] + eyes.min[1]) / 2,
    unit = (cy - skull.min[1]) / 0.08;
  function reshape(x, y, z, out, i) {
    const [a, b, c] = facePoint(x / unit, 1.393 + (y - cy) / unit, z / unit);
    out[i] = a * unit;
    out[i + 1] = cy + (b - 1.393) * unit;
    out[i + 2] = c * unit;
  }
  const seen = new Set(),
    moved = new Set();
  for (const node of doc.nodes.filter((n) => n.mesh != null)) {
    for (const p of doc.meshes[node.mesh].primitives) {
      if (node.name !== "Face" && !doc.materials[p.material].extras?.beard)
        continue;
      const index = p.attributes.POSITION;
      if (seen.has(index)) continue;
      seen.add(index);
      const pos = stream(model, index),
        src = pos.slice();
      for (let i = 0; i < pos.length; i += 3)
        reshape(src[i], src[i + 1], src[i + 2], pos, i);
      syncBounds(doc.accessors[index], pos);
      for (const { POSITION: id } of p.targets ?? []) {
        if (id == null || moved.has(id)) continue;
        moved.add(id);
        const delta = stream(model, id);
        for (let i = 0; i < delta.length; i += 3) {
          if (!delta[i] && !delta[i + 1] && !delta[i + 2]) continue;
          reshape(
            src[i] + delta[i],
            src[i + 1] + delta[i + 1],
            src[i + 2] + delta[i + 2],
            delta,
            i,
          );
          for (let k = i; k < i + 3; k++) delta[k] -= pos[k];
        }
        syncBounds(doc.accessors[id], delta);
      }
    }
  }
}

// The shared face UV uses the same landmarks on both starters. Work over the
// final skin and makeup maps so custom colors and markings survive.
function portrait(img, lip) {
  const fade = (a) => {
    const u = Math.max(0, Math.min(1, a));
    return u * u * (3 - 2 * u);
  };
  const { width: w, height: h, channels: c, data: d } = img;
  if (c < 3 || img.depth !== 8) return;
  const pigment = (lip || "#743a3e")
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = Math.abs((i + 0.5) / w - 0.5) * 400,
        y = ((j + 0.5) * 400) / h,
        k = c * (j * w + i);
      // Feather the portrait tint into the untouched upper forehead and
      // temples. A hard UV cutoff leaves a horizontal stripe under bangs.
      const coverage = fade((y - 78) / 74) * fade((145 - x) / 27);
      if (!coverage) continue;
      function tint(v, rgb) {
        const t = coverage * Math.min(1, Math.max(0, v));
        for (let n = 0; n < 3; n++)
          d[k + n] = Math.round(d[k + n] * (1 - t) + rgb[n] * t);
      }
      tint(0.35 * gauss(x, y - 152, 140, 44), [59, 27, 38]);
      tint(0.38 * gauss(x - 83, y - 267, 35, 20), [201, 83, 76]);
      tint(0.29 * gauss(x - 63, y - 222, 51, 31), [110, 44, 64]);
      tint(
        0.86 * gauss(x - 65, y - 216 + 0.18 * (x - 64), 45, 16),
        [57, 28, 46],
      );
      tint(0.35 * gauss(x - 13, y - 260, 7, 19), [146, 70, 67]);
      tint(0.51 * gauss(x, y - 270, 7, 6), [255, 227, 182]);
      tint(0.75 * gauss(x - 5, y - 276, 7, 2.7), [80, 40, 49]);
      let v = y - 303.1,
        u = x / 32;
      tint(0.34 * gauss(x, y - 316, 17, 3), [87, 44, 48]);
      if (u < 1.12) {
        let top = (6.5 + 3.4 * gauss(x - 8, 0, 5, 1)) * (1 - u * u),
          low = 9 * (1 - u * u);
        tint(
          Math.min(top + v, low - v) * 0.68,
          pigment.map(
            (a, i) =>
              0.55 * a + 0.45 * (v < 0 ? [123, 39, 53] : [177, 72, 82])[i],
          ),
        );
        tint(0.95 * gauss(x, v, 28, 2.05), [55, 17, 28]);
        tint(0.45 * gauss(x - 6, v - 4.6, 9, 2.1), [255, 182, 155]);
      }
    }
}

// Test the padded rectangle of each UV triangle against an integral alpha map.
function trimHidden(model, p, img) {
  const { doc } = model;
  const { width: w, height: h, data, channels: c } = img;
  if (c !== 4 || img.depth !== 8) return;
  const stride = w + 1,
    s = new Uint32Array((w + 1) * (h + 1));
  for (let j = 0; j < h; j++)
    for (let x = 0, t = 0; x < w; x++) {
      t += Number(data[4 * (j * w + x) + 3] > 30);
      s[(j + 1) * stride + x + 1] = s[j * stride + x + 1] + t;
    }
  const uv = stream(model, p.attributes.TEXCOORD_0),
    idx = stream(model, p.indices);
  let n = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 2,
      b = idx[i + 1] * 2,
      d = idx[i + 2] * 2;
    let l = Math.floor(Math.min(uv[a], uv[b], uv[d]) * w),
      r = Math.ceil(Math.max(uv[a], uv[b], uv[d]) * w),
      u = Math.floor(Math.min(uv[a + 1], uv[b + 1], uv[d + 1]) * h),
      v = Math.ceil(Math.max(uv[a + 1], uv[b + 1], uv[d + 1]) * h);
    if (l >= 0 && r <= w && u >= 0 && v <= h) {
      l = Math.max(0, l - 2);
      r = Math.min(w, r + 2);
      u = Math.max(0, u - 2);
      v = Math.min(h, v + 2);
      if (
        s[v * stride + r] -
          s[u * stride + r] -
          s[v * stride + l] +
          s[u * stride + l] ===
        0
      )
        continue;
    }
    idx[n++] = idx[i];
    idx[n++] = idx[i + 1];
    idx[n++] = idx[i + 2];
  }
  if (n) setAccessorProp(doc.accessors[p.indices], "count", n);
}
export async function ps2Avatar(bytes, p, imageAt) {
  const model = readAvatar(bytes),
    { doc, binary } = model;
  planes(model);
  // Keep the chest just under the halter through simplification.
  if (p.wear?.Tops === "Tops-028") {
    const body = doc.meshes[doc.nodes.find((n) => n.name === "Body").mesh];
    const skin = body.primitives.find((q) =>
      /_Body_/.test(doc.materials[q.material].name),
    );
    if (skin) {
      const pos = stream(model, skin.attributes.POSITION);
      for (const i of new Set(stream(model, skin.indices))) {
        const j = 3 * i,
          x = pos[j],
          y = pos[j + 1],
          z = pos[j + 2];
        if (z > 0 && Math.abs(x) < 0.055 && y > 1.18 && y < 1.28)
          pos[j + 2] -=
            0.012 * gauss(x, y - 1.246, 0.037, 0.035) * Math.min(1, z / 0.018);
      }
      syncBounds(doc.accessors[skin.attributes.POSITION], pos);
    }
  }
  doc.asset.extras = {
    ...doc.asset.extras,
    mazatBuild: "PS2",
    mazatStyle: "PS2",
  };
  const changes = new Map();
  for (const i of new Set(
    doc.meshes.flatMap((m) => m.primitives.map((q) => q.material)),
  )) {
    const mat = doc.materials[i],
      name = mat.name || "",
      face = /_Face_\d+_SKIN/.test(name),
      hair = /_Hair/.test(name);
    const png = imageAt(model, i);
    const toon = mat.extensions?.VRMC_materials_mtoon;
    if (toon)
      Object.assign(toon, {
        outlineWidthMode: "none",
        outlineWidthFactor: 0,
        shadingToonyFactor: 0.04,
        shadingShiftFactor: -0.21,
        shadeColorFactor: [0.42, 0.32, 0.43],
        rimLightingMixFactor: 0,
        parametricRimColorFactor: [0, 0, 0],
      });
    if (!png) continue;
    const limit = /Neck|Arms/.test(name)
      ? 512
      : /_CLOTH|Body|FaceBrow|Eyeline/.test(name)
        ? 256
        : hair
          ? 64
          : face
            ? 192
            : 128;
    let map = downsample(png, limit);
    if (face || hair) {
      const img = decode(map);
      if (img.palette) {
        img.data = convertIndexedToRgb(img);
        img.channels = img.data.length / (img.width * img.height);
        delete img.palette;
      }
      if (face && !p.textures[i]) portrait(img, p.lip);
      if (hair && img.channels >= 3 && img.depth === 8) {
        const color =
          p.hair === "Black"
            ? [0.69, 0.6, 0.73]
            : p.hair === "Blond"
              ? [0.79, 0.698, 0.53]
              : [0.91, 0.89, 0.94];
        for (let k = 0; k < img.data.length; k += img.channels)
          for (let j = 0; j < 3; j++)
            img.data[k + j] = Math.round(img.data[k + j] * color[j]);
      }
      map = encode(img);
    }
    changes.set(i, map);
  }
  // Many clothes use a full garment with an alpha cutout, even for a small strap.
  for (const mesh of doc.meshes)
    for (const primitive of mesh.primitives) {
      const i = primitive.material;
      if (changes.has(i) && /_CLOTH/.test(doc.materials[i].name))
        trimHidden(model, primitive, decode(changes.get(i)));
    }
  for (const sampler of doc.samplers ?? []) sampler.magFilter = 9728;
  const reduced = await mobileAvatar(
    replaceTextures(packAvatar(doc, [binary], binary.length), changes),
  );
  return bakeOcclusion(readAvatar(reduced), imageAt);
}
