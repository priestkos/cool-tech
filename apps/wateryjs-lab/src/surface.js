import { swashGLSL } from "./runup.js";

export const windX = Math.sin(0.48);
export const windZ = Math.cos(0.48);

const TAU = Math.PI * 2;
const gravity = 9.81;
const directions = [0.29, 0.55, 0.78, 0.06];
const wavelengths = [46, 33, 24, 17.5];
const amplitudes = [0.015, 0.0105, 0.008, 0.0055];
const phaseOffsets = [0.4, -1.23, 2.05, -2.61];
const waveNumbers = wavelengths.map(length => TAU / length);
const waveX = directions.map((angle, i) => Math.sin(angle) * waveNumbers[i]);
const waveZ = directions.map((angle, i) => Math.cos(angle) * waveNumbers[i]);
const angularFrequencies = waveNumbers.map(k => Math.sqrt(gravity * k));

function envelope(x, z, t) {
  const a = 0.024 * x - 0.017 * z - 0.16 * t + 0.43;
  const b = -0.013 * x - 0.021 * z - 0.12 * t - 1.07;
  return 0.88 + 0.075 * Math.cos(a) + 0.055 * Math.cos(b);
}

export function swell(x, z, t) {
  let height = 0;
  for (let i = 0; i < waveNumbers.length; i++) {
    const phase = waveX[i] * x + waveZ[i] * z - angularFrequencies[i] * t + phaseOffsets[i];
    height += amplitudes[i] * Math.sin(phase);
  }
  return envelope(x, z, t) * height;
}

export function liftWeight(bank, wind, fetch, shade) {
  const shore = bank <= 0 ? 0 : 1 - Math.exp(-bank / 0.55);
  const exposure = Math.max(0, Math.min(1, fetch));
  const shelter = 1 - 0.72 * Math.max(0, Math.min(1, shade));
  return Math.max(0, Math.min(0.72, 0.22 * Math.max(0, wind) * shore * exposure * shelter));
}

export function lift(x, z, t, wave, weight, runup = 0) {
  const height = Math.max(0, Math.min(1, weight)) * (wave + swell(x, z, t)) + runup;
  return Math.max(-0.045, Math.min(0.045, height));
}

const glslFloat = value => value.toFixed(9);
const glslVec4 = values => "vec4(" + values.map(glslFloat).join(",") + ")";

export const surfaceGLSL = [
  "const vec2 basinWind=vec2(" + glslFloat(windX) + "," + glslFloat(windZ) + ");",
  "const vec4 swellX=" + glslVec4(waveX) + ";",
  "const vec4 swellZ=" + glslVec4(waveZ) + ";",
  "const vec4 swellAmp=" + glslVec4(amplitudes) + ";",
  "const vec4 swellOmega=" + glslVec4(angularFrequencies) + ";",
  "const vec4 swellOffset=" + glslVec4(phaseOffsets) + ";"
].join("\n") + "\n" + swashGLSL + "\n" + [
  "vec4 swellPhase(vec2 p,float t){",
  "  return swellX*p.x+swellZ*p.y-swellOmega*t+swellOffset;",
  "}",
  "float swellEnvelope(vec2 p,float t){",
  "  float a=0.024*p.x-0.017*p.y-0.16*t+0.43;",
  "  float b=-0.013*p.x-0.021*p.y-0.12*t-1.07;",
  "  return 0.88+0.075*cos(a)+0.055*cos(b);",
  "}",
  "vec2 swellEnvelopeGradient(vec2 p,float t){",
  "  float a=0.024*p.x-0.017*p.y-0.16*t+0.43;",
  "  float b=-0.013*p.x-0.021*p.y-0.12*t-1.07;",
  "  return vec2(-0.075*0.024*sin(a)+0.055*0.013*sin(b),",
  "    0.075*0.017*sin(a)+0.055*0.021*sin(b));",
  "}",
  "float swell(vec2 p,float t){",
  "  return swellEnvelope(p,t)*dot(swellAmp,sin(swellPhase(p,t)));",
  "}",
  "vec2 swellSlope(vec2 p,float t){",
  "  vec4 phase=swellPhase(p,t);",
  "  vec4 crest=swellAmp*cos(phase);",
  "  float base=dot(swellAmp,sin(phase));",
  "  float env=swellEnvelope(p,t);",
  "  vec2 grad=swellEnvelopeGradient(p,t);",
  "  return env*vec2(dot(crest,swellX),dot(crest,swellZ))+base*grad;",
  "}",
  "float liftWeight(vec4 flow,float wind){",
  "  float shore=flow.z<=0.0?0.0:1.0-exp(-flow.z/0.55);",
  "  float exposure=clamp(flow.y,0.0,1.0);",
  "  float shelter=1.0-0.72*clamp(flow.w,0.0,1.0);",
  "  return clamp(0.22*max(wind,0.0)*shore*exposure*shelter,0.0,0.72);",
  "}",
  "float lift(vec2 p,float t,float wave,float weight,float runup){",
  "  return clamp(clamp(weight,0.0,1.0)*(wave+swell(p,t))+runup,-0.045,0.045);",
  "}"
].join("\n");
