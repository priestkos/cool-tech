// Independent WebGL2 fallback: 3-cascade Stockham IFFT, persistent foam, bathymetry, barge & splashes.
const OceanWebGL = (() => {
  const n = OceanSpectrum.size;
  const bands = OceanSpectrum.lengths.length;
  const stages = Math.log2(n);
  const splashCount = OceanCompute.splashCount;
  const fullScreenVS = `#version 300 es
  void main() {
    vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
    gl_Position = vec4(p, 0.0, 1.0);
  }`;

  const geoCommon = `
  const vec2 ISLAND_POS = vec2(-16.0, -24.0);
  const vec2 BARGE_POS = vec2(7.5, -8.5);
  const float BARGE_YAW = 0.62;
  vec2 bargeForward() { return vec2(sin(BARGE_YAW), cos(BARGE_YAW)); }
  vec2 bargeRight() { return vec2(cos(BARGE_YAW), -sin(BARGE_YAW)); }
  float seafloorHeight(vec2 xz, float islandOn) {
    if (islandOn < 0.5) return -24.0;
    vec2 d = xz - ISLAND_POS;
    float rShelf = length(vec2(d.x * 0.78 + d.y * 0.22, d.y * 0.92 - d.x * 0.16));
    float rMain = length(vec2((d.x + 1.4) * 1.05 + d.y * 0.35, (d.y - 0.8) * 1.15 - d.x * 0.22));
    float rSpur = length(vec2((d.x - 6.8) * 1.15, (d.y + 3.6) * 1.35));
    float rReef = length(vec2((d.x + 7.5) * 0.95, (d.y - 4.5) * 1.05));
    float crags = 0.65 * sin(d.x * 0.42 + d.y * 0.27) * cos(d.y * 0.38 - d.x * 0.31)
      + 0.32 * sin(d.x * 0.95 - d.y * 0.72) + 0.18 * cos(d.x * 1.5 + d.y * 1.3);
    float shelf = 22.8 * exp(-(rShelf * rShelf) / 560.0) + 5.2 * exp(-(rReef * rReef) / 140.0);
    float rocks = 5.4 * exp(-(rMain * rMain) / 62.0) + 2.8 * exp(-(rSpur * rSpur) / 36.0);
    return -24.0 + shelf + rocks + crags * exp(-(rShelf * rShelf) / 260.0);
  }
  float shoreDamp(vec2 xz, float islandOn) {
    float depth = max(0.0, -seafloorHeight(xz, islandOn));
    return mix(0.14, 1.0, smoothstep(0.0, 4.5, depth));
  }`;

  const evolveFS = `#version 300 es
  precision highp float;
  const int N = ${n};
  const float TAU = 6.28318530718;
  uniform sampler2D uDesired;
  uniform sampler2D uModes;
  uniform float uTime;
  uniform float uDt;
  uniform vec4 uLengths;
  layout(location = 0) out vec4 outModes;
  layout(location = 1) out vec4 outWaves;
  vec2 cmul(vec2 a, vec2 b) { return vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x); }
  void main() {
    ivec2 px = ivec2(gl_FragCoord.xy);
    int band = px.y / N;
    ivec2 cell = ivec2(px.x, px.y - band * N);
    vec2 signedIdx = vec2(cell.x >= N/2 ? cell.x - N : cell.x, cell.y >= N/2 ? cell.y - N : cell.y);
    float len = band == 0 ? uLengths.x : (band == 1 ? uLengths.y : uLengths.z);
    vec2 k = signedIdx * TAU / len;
    float km = length(k);
    float omega = sqrt(9.81 * km);
    float response = clamp(8.0 / max(omega, 0.01), 0.45, 14.0);
    vec4 cur = texelFetch(uModes, px, 0);
    vec4 tgt = texelFetch(uDesired, px, 0);
    vec4 a = mix(cur, tgt, 1.0 - exp(-uDt / response));
    outModes = a;
    vec2 phase = vec2(cos(omega * uTime), -sin(omega * uTime) * 0.94);
    vec2 h = cmul(a.xy, phase) + cmul(a.zw, phase) * vec2(1.0, -1.0);
    vec2 unit = k / max(km, 0.00001);
    vec2 plusI = vec2(-h.y, h.x);
    outWaves = vec4(h, plusI * unit.x - h * unit.y);
  }`;

  const fftFS = `#version 300 es
  precision highp float;
  const int N = ${n};
  const int HALF = ${n / 2};
  const float TAU = 6.28318530718;
  uniform sampler2D uSource;
  uniform int uSpan;
  uniform int uVertical;
  out vec4 outVal;
  vec2 cmul(vec2 a, vec2 b) { return vec2(a.x*b.x - a.y*b.y, a.x*b.y + a.y*b.x); }
  void main() {
    ivec2 px = ivec2(gl_FragCoord.xy);
    int band = px.y / N;
    int yLocal = px.y - band * N;
    int idx = uVertical == 1 ? yLocal : px.x;
    int step2 = uSpan * 2;
    int block = idx / step2;
    int j = idx - block * step2;
    int k = j >= uSpan ? j - uSpan : j;
    int in0 = block * uSpan + k;
    int in1 = in0 + HALF;
    ivec2 p0 = uVertical == 1 ? ivec2(px.x, band * N + in0) : ivec2(in0, px.y);
    ivec2 p1 = uVertical == 1 ? ivec2(px.x, band * N + in1) : ivec2(in1, px.y);
    vec4 even = texelFetch(uSource, p0, 0);
    vec4 odd = texelFetch(uSource, p1, 0);
    float angle = TAU * float(k) / float(step2);
    vec2 tw = vec2(cos(angle), sin(angle));
    vec4 rot = vec4(cmul(odd.xy, tw), cmul(odd.zw, tw));
    outVal = j >= uSpan ? (even - rot) : (even + rot);
  }`;

  const surfaceFS = `#version 300 es
  precision highp float;
  precision highp sampler2DArray;
  const int N = ${n};
  const int MASK = ${n - 1};
  const float CHOP = 1.35;
  uniform sampler2D uSpatial;
  uniform sampler2DArray uPrevFoam;
  uniform int uBand;
  uniform float uLength;
  uniform vec2 uWind;
  uniform float uDt;
  layout(location = 0) out vec4 outDisp;
  layout(location = 1) out vec4 outDetail;
  vec4 at(int x, int z) {
    return texelFetch(uSpatial, ivec2(x & MASK, uBand * N + (z & MASK)), 0);
  }
  void main() {
    ivec2 px = ivec2(gl_FragCoord.xy);
    float deriv = 0.5 * float(N) / uLength;
    vec3 gain = vec3(CHOP, 1.0, CHOP) * deriv;
    vec3 ex = (at(px.x + 1, px.y).zxw - at(px.x - 1, px.y).zxw) * gain;
    vec3 ez = (at(px.x, px.y + 1).zxw - at(px.x, px.y - 1).zxw) * gain;
    vec3 tx = vec3(1.0, 0.0, 0.0) + ex;
    vec3 tz = vec3(0.0, 0.0, 1.0) + ez;
    vec3 normal = normalize(cross(tz, tx));
    float mean = 0.5 * (tx.x + tz.z);
    float gap = 0.5 * (tx.x - tz.z);
    float squeeze = mean - sqrt(max(gap * gap + tz.x * tx.z, 0.0));
    float downwind = smoothstep(0.0, 0.2, dot(normal.xz, uWind));
    float crest = clamp(1.0 - squeeze, 0.0, 1.0) * downwind;
    vec2 uv = (vec2(px) + 0.5) / float(N) - uWind * 1.35 * uDt / uLength;
    float prev = texture(uPrevFoam, vec3(uv, float(uBand))).w;
    float foam = max(crest, prev * exp(-uDt / 1.9));
    vec4 v = at(px.x, px.y);
    outDisp = vec4(v.z * CHOP, v.x, v.w * CHOP, foam);
    outDetail = vec4(normal, foam);
  }`;

  const waveLookup = `
  vec3 waveDisp(vec2 q) {
    vec3 sum = vec3(0.0);
    sum += texture(uDisp, vec3(q / uLengths.x + 0.5 / float(N), 0.0)).xyz;
    if (BANDS > 1) sum += texture(uDisp, vec3(q / uLengths.y + 0.5 / float(N), 1.0)).xyz;
    if (BANDS > 2) sum += texture(uDisp, vec3(q / uLengths.z + 0.5 / float(N), 2.0)).xyz;
    return sum;
  }
  float elevation(vec2 world) {
    vec2 q = world;
    for (int i = 0; i < 4; i++) q = world - waveDisp(q).xz;
    return waveDisp(q).y;
  }`;

  const buoyFS = `#version 300 es
  precision highp float;
  precision highp sampler2DArray;
  const int N = ${n};
  const int BANDS = ${bands};
  uniform sampler2DArray uDisp;
  uniform sampler2D uBody;
  uniform vec4 uLengths;
  uniform float uDt;
  out vec4 outBody;
  ${geoCommon}
  ${waveLookup}
  void main() {
    int slot = int(gl_FragCoord.x);
    if (slot < 2) {
      vec2 c = vec2(2.0, -1.0);
      float arm = 0.95;
      float west = elevation(c - vec2(arm, 0.0));
      float east = elevation(c + vec2(arm, 0.0));
      float north = elevation(c - vec2(0.0, arm));
      float south = elevation(c + vec2(0.0, arm));
      vec3 goal = vec3((west + east + north + south) * 0.25, (east - west) / (2.0 * arm), (south - north) / (2.0 * arm));
      vec3 pos = texelFetch(uBody, ivec2(0, 0), 0).xyz;
      vec3 vel = texelFetch(uBody, ivec2(1, 0), 0).xyz;
      for (int j = 0; j < 4; j++) {
        float dt = uDt * 0.25;
        vel += ((goal - pos) * 40.0 - vel * 9.0) * dt;
        pos += vel * dt;
      }
      outBody = slot == 0 ? vec4(pos, 0.0) : vec4(vel, 0.0);
    } else {
      vec2 fwd = bargeForward(), rgt = bargeRight();
      float hw = 2.1, hl = 4.4;
      float hBL = elevation(BARGE_POS - rgt * hw + fwd * hl);
      float hBR = elevation(BARGE_POS + rgt * hw + fwd * hl);
      float hML = elevation(BARGE_POS - rgt * hw);
      float hMR = elevation(BARGE_POS + rgt * hw);
      float hSL = elevation(BARGE_POS - rgt * hw - fwd * hl);
      float hSR = elevation(BARGE_POS + rgt * hw - fwd * hl);
      vec3 goal = vec3((hBL + hBR + hML + hMR + hSL + hSR) / 6.0,
        clamp(((hBL + hBR) - (hSL + hSR)) / (4.0 * hl), -0.32, 0.32),
        clamp(((hBR + hMR + hSR) - (hBL + hML + hSL)) / (6.0 * hw), -0.36, 0.36));
      vec3 pos = texelFetch(uBody, ivec2(2, 0), 0).xyz;
      vec3 vel = texelFetch(uBody, ivec2(3, 0), 0).xyz;
      for (int j = 0; j < 4; j++) {
        float dt = uDt * 0.25;
        vel += ((goal - pos) * vec3(14.0, 11.0, 13.0) - vel * vec3(4.8, 4.6, 5.0)) * dt;
        pos += vel * dt;
      }
      outBody = slot == 2 ? vec4(pos, 0.0) : vec4(vel, 0.0);
    }
  }`;

  const probesFS = `#version 300 es
  precision highp float;
  precision highp sampler2DArray;
  const int N = ${n};
  const int BANDS = ${bands};
  uniform sampler2DArray uDisp;
  uniform sampler2D uBody;
  uniform sampler2D uEmitters;
  uniform vec4 uLengths;
  uniform float uDt;
  uniform float uBarge;
  out vec4 outEmit;
  ${geoCommon}
  ${waveLookup}
  vec4 probeDef(int idx) {
    if (idx == 0) return vec4(-1.8, 5.2, -0.35, 0.94);
    if (idx == 1) return vec4( 0.0, 5.4,  0.00, 1.00);
    if (idx == 2) return vec4( 1.8, 5.2,  0.35, 0.94);
    if (idx == 3) return vec4(-2.45, 3.6, -1.0, 0.0);
    if (idx == 4) return vec4(-2.45, 1.8, -1.0, 0.0);
    if (idx == 5) return vec4(-2.45, 0.0, -1.0, 0.0);
    if (idx == 6) return vec4(-2.45,-1.8, -1.0, 0.0);
    if (idx == 7) return vec4(-2.45,-3.6, -1.0, 0.0);
    if (idx == 8) return vec4( 2.45, 3.6,  1.0, 0.0);
    if (idx == 9) return vec4( 2.45, 1.8,  1.0, 0.0);
    if (idx == 10) return vec4(2.45, 0.0,  1.0, 0.0);
    if (idx == 11) return vec4(2.45,-1.8,  1.0, 0.0);
    if (idx == 12) return vec4(2.45,-3.6,  1.0, 0.0);
    if (idx == 13) return vec4(-1.6,-5.2, -0.3,-0.95);
    if (idx == 14) return vec4( 0.0,-5.4,  0.0,-1.00);
    return vec4(1.6, -5.2, 0.3, -0.95);
  }
  void main() {
    ivec2 px = ivec2(gl_FragCoord.xy);
    int e = px.x;
    vec4 def = probeDef(e);
    vec2 fwd = bargeForward(), rgt = bargeRight();
    vec2 worldXZ = BARGE_POS + rgt * def.x + fwd * def.y;
    vec2 outXZ = normalize(rgt * def.z + fwd * def.w);
    vec3 bPos = texelFetch(uBody, ivec2(2, 0), 0).xyz;
    vec3 bVel = texelFetch(uBody, ivec2(3, 0), 0).xyz;
    float hullY = bPos.x + bPos.y * def.y + bPos.z * def.x;
    float hullVy = bVel.x + bVel.y * def.y + bVel.z * def.x;
    float eta = elevation(worldXZ);
    float prevEta = texelFetch(uEmitters, ivec2(e, 1), 0).y;
    float impact = 0.0;
    if (uDt > 0.0001 && uBarge > 0.5) {
      float relV = (eta - prevEta) / uDt - hullVy;
      float wet = smoothstep(-0.45, 0.20, eta - hullY);
      impact = clamp((relV - 0.42) * 0.75, 0.0, 2.5) * wet;
    }
    outEmit = px.y == 0 ? vec4(worldXZ.x, max(eta, hullY) + 0.12, worldXZ.y, impact) : vec4(outXZ.x, eta, outXZ.y, 0.0);
  }`;

  const splashUpdateFS = `#version 300 es
  precision highp float;
  uniform sampler2D uEmitters;
  uniform sampler2D uParticles;
  uniform vec2 uWind;
  uniform float uTime;
  uniform float uDt;
  uniform float uBarge;
  out vec4 outPart;
  float hash1(float n) { return fract(sin(n) * 43758.5453123); }
  void main() {
    ivec2 px = ivec2(gl_FragCoord.xy);
    int i = px.x;
    vec4 p0 = texelFetch(uParticles, ivec2(i, 0), 0);
    vec4 p1 = texelFetch(uParticles, ivec2(i, 1), 0);
    if (p0.w < p1.w && p1.w > 0.0) {
      vec3 vel = p1.xyz + (vec3(uWind.x * 2.4, -9.81, uWind.y * 2.4) - p1.xyz * 0.55) * uDt;
      vec3 pos = p0.xyz + vel * uDt;
      float age = pos.y < -1.2 ? p1.w : p0.w + uDt;
      outPart = px.y == 0 ? vec4(pos, age) : vec4(vel, p1.w);
      return;
    }
    if (uBarge > 0.5 && uDt > 0.0001) {
      int e = i & 15;
      vec4 em = texelFetch(uEmitters, ivec2(e, 0), 0);
      vec4 en = texelFetch(uEmitters, ivec2(e, 1), 0);
      float seed = float(i) * 17.31 + floor(uTime * 60.0) * 1.37;
      if (em.w > 0.06 && hash1(seed) < em.w * 0.24) {
        float r1 = hash1(seed + 19.1), r2 = hash1(seed + 47.3), r3 = hash1(seed + 83.7), r4 = hash1(seed + 127.9);
        vec2 tang = vec2(-en.z, en.x);
        vec2 jitter = tang * (r1 - 0.5) * 1.6 + vec2(en.x, en.z) * r2 * 0.35;
        vec3 spawnPos = em.xyz + vec3(jitter.x, r3 * 0.25, jitter.y);
        float boost = 0.65 + 0.55 * em.w;
        float outSpeed = (1.1 + 2.5 * r2) * boost;
        float upSpeed = (2.4 + 3.6 * r3) * boost;
        vec3 spawnVel = vec3(en.x * outSpeed + tang.x * (r4 - 0.5) * 1.4 + uWind.x * 1.2,
          upSpeed, en.z * outSpeed + tang.y * (r4 - 0.5) * 1.4 + uWind.y * 1.2);
        outPart = px.y == 0 ? vec4(spawnPos, 0.0) : vec4(spawnVel, 0.55 + 0.72 * r4);
        return;
      }
    }
    outPart = px.y == 0 ? p0 : p1;
  }`;

  const cameraCommon = `
  const vec3 FOCUS = vec3(0.0, 0.0, -3.0);
  const float FOCAL = 2.41421356;
  uniform float uAspect;
  uniform float uCameraScale;
  uniform float uBearing;
  uniform float uTilt;
  vec3 cameraRight() { return vec3(cos(uBearing), 0.0, sin(uBearing)); }
  vec3 cameraForward() { return vec3(sin(uBearing) * cos(uTilt), -sin(uTilt), -cos(uBearing) * cos(uTilt)); }
  vec3 eye() { return FOCUS - cameraForward() * length(vec2(16.0, 23.0)) * uCameraScale; }
  vec4 project(vec3 world) {
    vec3 rel = world - eye();
    vec3 forward = cameraForward();
    vec3 right = cameraRight();
    float depth = dot(rel, forward);
    vec3 up = cross(right, forward);
    return vec4(dot(rel, right) * FOCAL / uAspect, dot(rel, up) * FOCAL, depth - 0.2, depth);
  }`;

  const srgbCommon = `
  vec3 srgbToLinear(vec3 c) {
    return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, lessThanEqual(c, vec3(0.04045)));
  }
  vec3 linearToSrgb(vec3 c) {
    c = clamp(c, 0.0, 1.0);
    return mix(pow(c, vec3(1.0 / 2.4)) * 1.055 - 0.055, c * 12.92, lessThanEqual(c, vec3(0.0031308)));
  }`;

  const waterVS = `#version 300 es
  precision highp float;
  precision highp sampler2DArray;
  const int N = ${n};
  const int BANDS = ${bands};
  layout(location = 0) in vec3 aVertex;
  uniform sampler2DArray uDisp;
  uniform vec4 uLengths;
  uniform float uIsland;
  ${geoCommon}
  ${cameraCommon}
  out vec3 vWorld;
  out vec2 vLocal;
  vec3 waveDisp(vec2 q) {
    vec3 sum = vec3(0.0);
    sum += texture(uDisp, vec3(q / uLengths.x + 0.5 / float(N), 0.0)).xyz;
    if (BANDS > 1) sum += texture(uDisp, vec3(q / uLengths.y + 0.5 / float(N), 1.0)).xyz;
    if (BANDS > 2) sum += texture(uDisp, vec3(q / uLengths.z + 0.5 / float(N), 2.0)).xyz;
    return sum;
  }
  void main() {
    vec2 footprint = vec2(max(1.0, uAspect / 2.5), 1.0) * uCameraScale;
    vec2 local = (aVertex.xz - FOCUS.xz) * footprint;
    vec2 right = cameraRight().xz;
    vec2 q = FOCUS.xz + right * local.x + vec2(-right.y, right.x) * local.y;
    vec3 world = vec3(q.x, 0.0, q.y) + waveDisp(q) * shoreDamp(q, uIsland);
    vWorld = world;
    vLocal = q;
    gl_Position = project(world);
  }`;

  const waterFS = `#version 300 es
  precision highp float;
  precision highp sampler2DArray;
  const int N = ${n};
  const int BANDS = ${bands};
  uniform sampler2DArray uDetail;
  uniform sampler2D uFoamTex;
  uniform vec4 uLengths;
  uniform vec2 uWind;
  uniform float uTime;
  uniform float uFoam;
  uniform float uIsland;
  uniform float uBarge;
  ${geoCommon}
  ${cameraCommon}
  ${srgbCommon}
  in vec3 vWorld;
  in vec2 vLocal;
  out vec4 fragColor;
  vec4 surfaceDetail(vec2 q) {
    vec3 normal = vec3(0.0, 1.0, 0.0);
    float foam = 0.0;
    vec4 s0 = texture(uDetail, vec3(q / uLengths.x + 0.5 / float(N), 0.0));
    vec3 n0 = normalize(s0.xyz);
    normal += vec3(n0.x, n0.y - 1.0, n0.z);
    foam = max(foam, s0.w);
    if (BANDS > 1) {
      vec4 s1 = texture(uDetail, vec3(q / uLengths.y + 0.5 / float(N), 1.0));
      vec3 n1 = normalize(s1.xyz);
      normal += vec3(n1.x, n1.y - 1.0, n1.z);
      foam = max(foam, s1.w);
    }
    if (BANDS > 2) {
      vec4 s2 = texture(uDetail, vec3(q / uLengths.z + 0.5 / float(N), 2.0));
      vec3 n2 = normalize(s2.xyz);
      normal += vec3(n2.x, n2.y - 1.0, n2.z);
      foam = max(foam, s2.w);
    }
    float damp = shoreDamp(q, uIsland);
    return vec4(normalize(mix(vec3(0.0, 1.0, 0.0), normalize(normal), damp)), foam * damp);
  }
  float bargeDistance(vec2 xz) {
    vec2 rel = xz - BARGE_POS;
    vec2 loc = vec2(dot(rel, bargeRight()), dot(rel, bargeForward()));
    vec2 d = abs(loc) - vec2(2.38, 4.72);
    return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
  }
  float compositeFoam(vec2 q, vec2 worldXZ, float crest, float waterDepth) {
    vec2 drift = uWind * uTime * 0.035;
    float macroWeb = texture(uFoamTex, q / 22.0 - drift).r;
    vec2 fineUV = vec2(q.x * 0.866 - q.y * 0.5, q.x * 0.5 + q.y * 0.866) / 7.5 - drift * 1.6;
    float fineBubbles = texture(uFoamTex, fineUV).g;
    float pattern = clamp(macroWeb * 0.56 + fineBubbles * 0.56, 0.0, 1.0);
    float crestRaw = smoothstep(0.11, 0.56, crest);
    float crestFoam = crestRaw * smoothstep(0.15, 0.62, pattern + crestRaw * 0.48);
    float shoreFoam = 0.0;
    if (uIsland > 0.5) {
      float surf = 0.76 + 0.24 * sin(waterDepth * 5.5 - uTime * 2.6 + macroWeb * 3.2);
      float band = smoothstep(1.9, 0.05, waterDepth) * surf;
      shoreFoam = band * smoothstep(0.16, 0.62, pattern + band * 0.52);
    }
    float hullFoam = 0.0;
    if (uBarge > 0.5) {
      float bd = bargeDistance(worldXZ) + (macroWeb - 0.5) * 0.75;
      float ring = smoothstep(1.85, 0.0, max(bd, 0.0));
      hullFoam = ring * smoothstep(0.20, 0.66, pattern + ring * 0.42) * 0.88;
    }
    return clamp(max(crestFoam, max(shoreFoam, hullFoam)), 0.0, 1.0) * uFoam;
  }
  vec3 shadeOcean(vec3 world, vec3 normal, float whitecaps, float waterDepth) {
    float grazing = pow(1.0 - clamp(dot(normal, normalize(eye() - world)), 0.0, 1.0), 2.2);
    float steepness = clamp(1.0 - normal.y, 0.0, 1.0);
    vec3 deep = srgbToLinear(vec3(16.0, 58.0, 67.0) / 255.0);
    vec3 turquoise = srgbToLinear(vec3(26.0, 158.0, 150.0) / 255.0);
    vec3 sand = srgbToLinear(vec3(196.0, 178.0, 136.0) / 255.0);
    vec3 sheen = srgbToLinear(vec3(134.0, 189.0, 184.0) / 255.0);
    vec3 foam = srgbToLinear(vec3(226.0, 238.0, 232.0) / 255.0);
    vec3 shallow = exp(-vec3(0.45, 0.16, 0.12) * waterDepth) * smoothstep(18.0, 0.0, waterDepth);
    vec3 bodyColor = mix(deep, turquoise, clamp(shallow.g * 1.05, 0.0, 1.0));
    vec3 baseColor = mix(bodyColor, sand * shallow, clamp(shallow.r * 0.88, 0.0, 1.0));
    float sheenWeight = mix(0.32, 1.0, smoothstep(0.0, 2.6, waterDepth));
    float tint = clamp((grazing + 0.75 * steepness) * sheenWeight, 0.0, 1.0);
    return mix(mix(baseColor, sheen, tint), foam, whitecaps);
  }
  void main() {
    vec4 detail = surfaceDetail(vLocal);
    float bed = seafloorHeight(vWorld.xz, uIsland);
    float waterDepth = max(0.0, vWorld.y - bed);
    float whitecaps = compositeFoam(vLocal, vWorld.xz, detail.w, waterDepth);
    fragColor = vec4(linearToSrgb(shadeOcean(vWorld, detail.xyz, whitecaps, waterDepth)), 1.0);
  }`;

  const islandVS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aWorld;
  ${cameraCommon}
  out vec3 vWorld;
  void main() { vWorld = aWorld; gl_Position = project(aWorld); }`;

  const islandFS = `#version 300 es
  precision highp float;
  uniform sampler2D uFoamTex;
  ${geoCommon}
  ${srgbCommon}
  in vec3 vWorld;
  out vec4 fragColor;
  void main() {
    float eps = 0.4;
    float hx = seafloorHeight(vWorld.xz + vec2(eps, 0.0), 1.0) - seafloorHeight(vWorld.xz - vec2(eps, 0.0), 1.0);
    float hz = seafloorHeight(vWorld.xz + vec2(0.0, eps), 1.0) - seafloorHeight(vWorld.xz - vec2(0.0, eps), 1.0);
    vec3 n = normalize(vec3(-hx, 2.0 * eps, -hz));
    float grain = texture(uFoamTex, vWorld.xz / 10.0).b;
    vec3 wetSand = srgbToLinear(vec3(112.0, 98.0, 74.0) / 255.0);
    vec3 drySand = srgbToLinear(vec3(184.0, 167.0, 132.0) / 255.0);
    vec3 rock = srgbToLinear(vec3(82.0, 86.0, 84.0) / 255.0);
    vec3 moss = srgbToLinear(vec3(68.0, 92.0, 66.0) / 255.0);
    vec3 col = mix(wetSand, drySand, smoothstep(0.15, 1.15, vWorld.y));
    col = mix(col, rock, smoothstep(1.3, 2.8, vWorld.y + grain * 0.5));
    col = mix(col, moss, smoothstep(2.6, 4.2, vWorld.y) * smoothstep(0.75, 0.95, n.y));
    float shade = 0.72 + 0.28 * clamp(n.y * 0.75 + n.x * 0.25 - n.z * 0.2, 0.0, 1.0);
    fragColor = vec4(linearToSrgb(col * (shade * (0.92 + 0.16 * grain))), 1.0);
  }`;

  const buoyVS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aLocal;
  uniform sampler2D uBody;
  ${cameraCommon}
  out vec3 vLocal;
  void main() {
    vec3 state = texelFetch(uBody, ivec2(0, 0), 0).xyz;
    vec3 side = normalize(vec3(1.0, state.y, 0.0));
    vec3 up = normalize(vec3(-state.y, 1.0, -state.z));
    vec3 forward = cross(side, up);
    vec3 world = vec3(2.0, state.x, -1.0) + side * aLocal.x + up * aLocal.y + forward * aLocal.z;
    vLocal = aLocal;
    gl_Position = project(world);
  }`;

  const buoyFSColor = `#version 300 es
  precision highp float;
  in vec3 vLocal;
  out vec4 fragColor;
  void main() {
    vec3 color = vec3(0.96, 0.31, 0.105);
    if (vLocal.y < 0.04) color = vec3(0.16, 0.19, 0.17);
    if (vLocal.y > 0.7 && vLocal.y < 1.12) color = vec3(0.96, 0.89, 0.7);
    fragColor = vec4(color * (0.83 + 0.13 * vLocal.x), 1.0);
  }`;

  const bargeVS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aLocal;
  uniform sampler2D uBody;
  ${geoCommon}
  ${cameraCommon}
  out vec3 vLocal;
  void main() {
    vec3 state = texelFetch(uBody, ivec2(2, 0), 0).xyz;
    vec2 fwd2 = bargeForward(), rgt2 = bargeRight();
    vec3 right = normalize(vec3(rgt2.x, state.z, rgt2.y));
    vec3 forward = normalize(vec3(fwd2.x, state.y, fwd2.y));
    vec3 up = normalize(cross(forward, right));
    vec3 orthoRight = cross(up, forward);
    vec3 world = vec3(BARGE_POS.x, state.x, BARGE_POS.y) + orthoRight * aLocal.x + up * aLocal.y + forward * aLocal.z;
    vLocal = aLocal;
    gl_Position = project(world);
  }`;

  const bargeFS = `#version 300 es
  precision highp float;
  in vec3 vLocal;
  out vec4 fragColor;
  void main() {
    vec3 col = vec3(0.24, 0.28, 0.31);
    if (vLocal.y < 0.12) col = vec3(0.46, 0.16, 0.12);
    else if (vLocal.y > 1.03 && abs(vLocal.x) < 1.82 && abs(vLocal.z) < 3.82) col = vec3(0.32, 0.35, 0.36);
    else if (vLocal.y > 1.72) col = vec3(0.76, 0.78, 0.75);
    else if (vLocal.y > 1.05) col = vec3(0.38, 0.41, 0.42);
    float shade = 0.76 + 0.18 * clamp(vLocal.y * 0.45, 0.0, 1.0) + 0.08 * clamp(vLocal.x / 2.4, -1.0, 1.0);
    fragColor = vec4(col * shade, 1.0);
  }`;

  const splashVS = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 aCorner;
  uniform sampler2D uParticles;
  ${cameraCommon}
  out vec3 vLocal;
  out float vAge;
  void main() {
    vec4 p0 = texelFetch(uParticles, ivec2(gl_InstanceID, 0), 0);
    vec4 p1 = texelFetch(uParticles, ivec2(gl_InstanceID, 1), 0);
    float life = p1.w;
    if (life <= 0.0 || p0.w >= life) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vLocal = vec3(0.0);
      vAge = 1.0;
      return;
    }
    float t = clamp(p0.w / life, 0.0, 1.0);
    float size = mix(0.42, 1.65, pow(t, 0.65));
    vec3 forward = cameraForward(), right = cameraRight(), up = cross(right, forward);
    vec3 world = p0.xyz + (right * aCorner.x + up * aCorner.y) * size;
    vLocal = vec3(aCorner.xy + 0.5, float(gl_InstanceID));
    vAge = t;
    gl_Position = project(world);
  }`;

  const splashFS = `#version 300 es
  precision highp float;
  uniform sampler2D uFoamTex;
  in vec3 vLocal;
  in float vAge;
  out vec4 fragColor;
  void main() {
    vec2 uv = vLocal.xy;
    float r = length(uv - 0.5) * 2.0;
    vec2 offset = vec2(fract(vLocal.z * 0.37), fract(vLocal.z * 0.73));
    vec4 noise = texture(uFoamTex, uv * 0.75 + offset);
    float spray = smoothstep(1.0, 0.18, r) * (0.42 + 0.78 * noise.g) * (0.55 + 0.45 * noise.b);
    float envelope = smoothstep(0.0, 0.12, vAge) * (1.0 - smoothstep(0.38, 1.0, vAge));
    float alpha = clamp(spray * envelope * 0.85, 0.0, 0.92);
    if (alpha < 0.02) discard;
    fragColor = vec4(vec3(232.0, 243.0, 239.0) / 255.0, alpha);
  }`;

  function create(canvas, settings) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) throw Error('WebGPU or WebGL2 is required.');
    if (!gl.getExtension('EXT_color_buffer_float')) {
      throw Error('WebGL2 float render targets (EXT_color_buffer_float) are required.');
    }
    const anisoExt = gl.getExtension('EXT_texture_filter_anisotropic');
    const maxAniso = anisoExt ? Math.min(8, gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;

    function compile(type, source) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error('WebGL2 shader error: ' + gl.getShaderInfoLog(s));
      return s;
    }
    function program(vs, fs) {
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error('WebGL2 link error: ' + gl.getProgramInfoLog(p));
      const loc = {};
      const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const name = gl.getActiveUniform(p, i).name;
        loc[name] = gl.getUniformLocation(p, name);
      }
      return { p, loc };
    }
    function tex2D(w, h, internalFormat, data = null) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, gl.RGBA, gl.FLOAT, data);
      return t;
    }
    function texArray(mipmap) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
      if (mipmap && anisoExt && maxAniso > 1) {
        gl.texParameterf(gl.TEXTURE_2D_ARRAY, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
      }
      gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA16F, n, n, bands, 0, gl.RGBA, gl.HALF_FLOAT, null);
      return t;
    }
    function fbo(attachments) {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      const bufs = attachments.map((tex, i) => {
        const slot = gl.COLOR_ATTACHMENT0 + i;
        gl.framebufferTexture2D(gl.FRAMEBUFFER, slot, gl.TEXTURE_2D, tex, 0);
        return slot;
      });
      gl.drawBuffers(bufs);
      return f;
    }
    function meshVao(mesh) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      const vb = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.vertices), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.indices), gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { vao, count: mesh.indices.length };
    }

    // Upload pre-baked procedural foam texture with hardware mipmaps + anisotropy.
    const foamSize = 256;
    const foamTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, foamTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, foamSize, foamSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, OceanFoam.generate(foamSize));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (anisoExt && maxAniso > 1) gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
    gl.generateMipmap(gl.TEXTURE_2D);

    const pEvolve = program(fullScreenVS, evolveFS);
    const pFft = program(fullScreenVS, fftFS);
    const pSurface = program(fullScreenVS, surfaceFS);
    const pBuoy = program(fullScreenVS, buoyFS);
    const pProbes = program(fullScreenVS, probesFS);
    const pSplashSim = program(fullScreenVS, splashUpdateFS);
    const pWater = program(waterVS, waterFS);
    const pIsland = program(islandVS, islandFS);
    const pFloat = program(buoyVS, buoyFSColor);
    const pBarge = program(bargeVS, bargeFS);
    const pSplashDraw = program(splashVS, splashFS);

    const h = n * bands;
    const desired = tex2D(n, h, gl.RGBA32F);
    const modes = [tex2D(n, h, gl.RGBA32F), tex2D(n, h, gl.RGBA32F)];
    const fftTex = [tex2D(n, h, gl.RGBA32F), tex2D(n, h, gl.RGBA32F)];
    const dispArray = [texArray(false), texArray(false)];
    const detailArray = texArray(true);
    const body = [tex2D(4, 1, gl.RGBA32F, new Float32Array(16)), tex2D(4, 1, gl.RGBA32F, new Float32Array(16))];
    const emitters = [tex2D(16, 2, gl.RGBA32F, new Float32Array(16 * 8)), tex2D(16, 2, gl.RGBA32F, new Float32Array(16 * 8))];
    const particles = [
      tex2D(splashCount, 2, gl.RGBA32F, new Float32Array(splashCount * 8)),
      tex2D(splashCount, 2, gl.RGBA32F, new Float32Array(splashCount * 8))
    ];

    const evolveFbos = [fbo([modes[1], fftTex[0]]), fbo([modes[0], fftTex[0]])];
    const fftFbos = [fbo([fftTex[0]]), fbo([fftTex[1]])];
    const surfaceFbos = [0, 1].map(dst => Array.from({ length: bands }, (_, b) => {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, dispArray[dst], 0, b);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, detailArray, 0, b);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      return f;
    }));
    const buoyFbos = [fbo([body[1]]), fbo([body[0]])];
    const probeFbos = [fbo([emitters[1]]), fbo([emitters[0]])];
    const splashFbos = [fbo([particles[1]]), fbo([particles[0]])];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const emptyVao = gl.createVertexArray();
    const waterMesh = meshVao(OceanMeshes.grid());
    const islandMesh = meshVao(OceanMeshes.island());
    const buoyMesh = meshVao(OceanMeshes.buoy());
    const bargeMesh = meshVao(OceanMeshes.barge());
    const quadMesh = meshVao(OceanMeshes.quad());
    const lengths = [...OceanSpectrum.lengths, 0, 0, 0].slice(0, 4);
    let wind = [0, -1], modeIdx = 0, dispIdx = 0, bodyIdx = 0, emitIdx = 0, partIdx = 0;

    function setSeaState(next, initialize = false) {
      const { pairs, peakLength } = OceanSpectrum.generate(next);
      const angle = (next.heading % 360) * Math.PI / 180;
      wind = [Math.sin(angle), -Math.cos(angle)];
      gl.bindTexture(gl.TEXTURE_2D, desired);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, h, gl.RGBA, gl.FLOAT, pairs);
      if (initialize) {
        gl.bindTexture(gl.TEXTURE_2D, modes[modeIdx]);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, h, gl.RGBA, gl.FLOAT, pairs);
      }
      return peakLength;
    }
    setSeaState(settings, true);

    function resize() {
      const dpr = Math.min(devicePixelRatio, 1.75);
      const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    }

    function setCamera(loc, aspect, cameraScale, bearing, tilt) {
      gl.uniform1f(loc.uAspect, aspect);
      gl.uniform1f(loc.uCameraScale, cameraScale);
      gl.uniform1f(loc.uBearing, bearing);
      gl.uniform1f(loc.uTilt, tilt);
    }

    function render(time, dt, aspect, cameraScale, bearing, tilt, options) {
      resize();
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(emptyVao);

      // 1. Evolve spectrum modes.
      gl.viewport(0, 0, n, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, evolveFbos[modeIdx]);
      gl.useProgram(pEvolve.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, desired);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, modes[modeIdx]);
      gl.uniform1i(pEvolve.loc.uDesired, 0);
      gl.uniform1i(pEvolve.loc.uModes, 1);
      gl.uniform1f(pEvolve.loc.uTime, time);
      gl.uniform1f(pEvolve.loc.uDt, dt);
      gl.uniform4fv(pEvolve.loc.uLengths, lengths);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      modeIdx ^= 1;

      // 2. 2D Stockham IFFT.
      gl.useProgram(pFft.p);
      gl.uniform1i(pFft.loc.uSource, 0);
      let src = 0;
      for (let vertical = 0; vertical < 2; vertical++) {
        gl.uniform1i(pFft.loc.uVertical, vertical);
        for (let s = 0; s < stages; s++) {
          const dst = src ^ 1;
          gl.bindFramebuffer(gl.FRAMEBUFFER, fftFbos[dst]);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fftTex[src]);
          gl.uniform1i(pFft.loc.uSpan, 1 << s);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          src = dst;
        }
      }

      // 3. Surface displacements, normals, and advected foam persistence.
      const nextDisp = dispIdx ^ 1;
      gl.viewport(0, 0, n, n);
      gl.useProgram(pSurface.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fftTex[src]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, dispArray[dispIdx]);
      gl.uniform1i(pSurface.loc.uSpatial, 0);
      gl.uniform1i(pSurface.loc.uPrevFoam, 1);
      gl.uniform2fv(pSurface.loc.uWind, wind);
      gl.uniform1f(pSurface.loc.uDt, dt);
      for (let b = 0; b < bands; b++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, surfaceFbos[nextDisp][b]);
        gl.uniform1i(pSurface.loc.uBand, b);
        gl.uniform1f(pSurface.loc.uLength, lengths[b]);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      dispIdx = nextDisp;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, detailArray);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);

      // 4. Buoy + barge buoyancy.
      gl.viewport(0, 0, 4, 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buoyFbos[bodyIdx]);
      gl.useProgram(pBuoy.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, dispArray[dispIdx]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, body[bodyIdx]);
      gl.uniform1i(pBuoy.loc.uDisp, 0);
      gl.uniform1i(pBuoy.loc.uBody, 1);
      gl.uniform4fv(pBuoy.loc.uLengths, lengths);
      gl.uniform1f(pBuoy.loc.uDt, dt);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      bodyIdx ^= 1;

      // 5. Barge hull impact probes + ballistic splash particle simulation.
      gl.viewport(0, 0, 16, 2);
      gl.bindFramebuffer(gl.FRAMEBUFFER, probeFbos[emitIdx]);
      gl.useProgram(pProbes.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, dispArray[dispIdx]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, body[bodyIdx]);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, emitters[emitIdx]);
      gl.uniform1i(pProbes.loc.uDisp, 0);
      gl.uniform1i(pProbes.loc.uBody, 1);
      gl.uniform1i(pProbes.loc.uEmitters, 2);
      gl.uniform4fv(pProbes.loc.uLengths, lengths);
      gl.uniform1f(pProbes.loc.uDt, dt);
      gl.uniform1f(pProbes.loc.uBarge, options.barge ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      emitIdx ^= 1;

      gl.viewport(0, 0, splashCount, 2);
      gl.bindFramebuffer(gl.FRAMEBUFFER, splashFbos[partIdx]);
      gl.useProgram(pSplashSim.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, emitters[emitIdx]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, particles[partIdx]);
      gl.uniform1i(pSplashSim.loc.uEmitters, 0);
      gl.uniform1i(pSplashSim.loc.uParticles, 1);
      gl.uniform2fv(pSplashSim.loc.uWind, wind);
      gl.uniform1f(pSplashSim.loc.uTime, time);
      gl.uniform1f(pSplashSim.loc.uDt, dt);
      gl.uniform1f(pSplashSim.loc.uBarge, options.barge ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      partIdx ^= 1;

      // 6. Render scene.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
      gl.clearColor(12 / 255, 39 / 255, 47 / 255, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      if (options.island) {
        gl.useProgram(pIsland.p);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, foamTex);
        gl.uniform1i(pIsland.loc.uFoamTex, 0);
        setCamera(pIsland.loc, aspect, cameraScale, bearing, tilt);
        gl.bindVertexArray(islandMesh.vao);
        gl.drawElements(gl.TRIANGLES, islandMesh.count, gl.UNSIGNED_INT, 0);
      }

      gl.useProgram(pWater.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, dispArray[dispIdx]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, detailArray);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, foamTex);
      gl.uniform1i(pWater.loc.uDisp, 0);
      gl.uniform1i(pWater.loc.uDetail, 1);
      gl.uniform1i(pWater.loc.uFoamTex, 2);
      gl.uniform4fv(pWater.loc.uLengths, lengths);
      gl.uniform2fv(pWater.loc.uWind, wind);
      gl.uniform1f(pWater.loc.uTime, time);
      gl.uniform1f(pWater.loc.uFoam, options.foam ? 1 : 0);
      gl.uniform1f(pWater.loc.uIsland, options.island ? 1 : 0);
      gl.uniform1f(pWater.loc.uBarge, options.barge ? 1 : 0);
      setCamera(pWater.loc, aspect, cameraScale, bearing, tilt);
      gl.bindVertexArray(waterMesh.vao);
      gl.drawElements(gl.TRIANGLES, waterMesh.count, gl.UNSIGNED_INT, 0);

      if (options.buoy) {
        gl.useProgram(pFloat.p);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, body[bodyIdx]);
        gl.uniform1i(pFloat.loc.uBody, 0);
        setCamera(pFloat.loc, aspect, cameraScale, bearing, tilt);
        gl.bindVertexArray(buoyMesh.vao);
        gl.drawElements(gl.TRIANGLES, buoyMesh.count, gl.UNSIGNED_INT, 0);
      }

      if (options.barge) {
        gl.useProgram(pBarge.p);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, body[bodyIdx]);
        gl.uniform1i(pBarge.loc.uBody, 0);
        setCamera(pBarge.loc, aspect, cameraScale, bearing, tilt);
        gl.bindVertexArray(bargeMesh.vao);
        gl.drawElements(gl.TRIANGLES, bargeMesh.count, gl.UNSIGNED_INT, 0);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.useProgram(pSplashDraw.p);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, particles[partIdx]);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, foamTex);
        gl.uniform1i(pSplashDraw.loc.uParticles, 0);
        gl.uniform1i(pSplashDraw.loc.uFoamTex, 1);
        setCamera(pSplashDraw.loc, aspect, cameraScale, bearing, tilt);
        gl.bindVertexArray(quadMesh.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, quadMesh.count, gl.UNSIGNED_INT, 0, splashCount);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }

    return { setSeaState, render, backend: 'webgl2' };
  }

  return { create };
})();
