const TAU = Math.PI * 2;
const windX = Math.sin(0.48);
const windZ = Math.cos(0.48);
const crossX = windZ;
const crossZ = -windX;

const pulsePeriod = 13.2;
const pulseAlong = TAU / 41;
const pulseBank = TAU / 74;
const pulseDecay = 1.5;
const packetAlong = TAU / 15.5;
const packetBank = TAU / 6.8;
const packetGroupAlong = TAU / 44;
const packetGroupBank = TAU / 19;
const packetDecay = 1.8;

function shoreEnvelope(bank) {
  const near = Math.max(0, Math.min(1, (bank - 0.01) / 0.17));
  const far = Math.max(0, Math.min(1, (bank - 2.15) / 0.4));
  const rise = near * near * (3 - 2 * near);
  const fade = 1 - far * far * (3 - 2 * far);
  const riseSlope = near > 0 && near < 1 ? 6 * near * (1 - near) / 0.17 : 0;
  const fadeSlope = far > 0 && far < 1 ? -6 * far * (1 - far) / 0.4 : 0;
  return [rise * fade, riseSlope * fade + rise * fadeSlope];
}

function shoreWaves(alongshore, bank, time, strength) {
  if (bank < 0.01 || bank > 2.55 || strength <= 0) return [0, 0, 0];

  const pulsePhase = TAU * (time / pulsePeriod - alongshore / 41 - bank / 74 + 0.14);
  const pulse = 0.5 - 0.5 * Math.cos(pulsePhase);
  const pulseSin = 0.5 * Math.sin(pulsePhase);
  const pulseBase = 0.0105 * Math.exp(-bank / pulseDecay);
  const pulseHeight = pulseBase * pulse;
  const pulseAlongSlope = pulseBase * pulseSin * (-pulseAlong);
  const pulseBankSlope = pulseBase * (pulseSin * (-pulseBank) - pulse / pulseDecay);

  const phase = TAU * (alongshore / 15.5 + bank / 6.8 - time / 7.5) + 0.43;
  const groupPhase = TAU * (alongshore / 44 + bank / 19 - time / 14) + 1.2;
  const carrier = Math.cos(phase);
  const carrierSin = Math.sin(phase);
  const gate = 0.52 + 0.48 * Math.cos(groupPhase);
  const gateAlongSlope = -0.48 * Math.sin(groupPhase) * packetGroupAlong;
  const gateBankSlope = -0.48 * Math.sin(groupPhase) * packetGroupBank;
  const packetBase = 0.0082 * Math.exp(-bank / packetDecay);
  const packetHeight = packetBase * gate * carrier;
  const packetAlongSlope = packetBase * (gateAlongSlope * carrier - gate * carrierSin * packetAlong);
  const packetBankSlope = packetBase * (gateBankSlope * carrier - gate * carrierSin * packetBank - gate * carrier / packetDecay);

  const [envelope, envelopeSlope] = shoreEnvelope(bank);
  const height = strength * envelope * (pulseHeight + packetHeight);
  const alongSlope = strength * envelope * (pulseAlongSlope + packetAlongSlope);
  const bankSlope = strength * (envelopeSlope * (pulseHeight + packetHeight) + envelope * (pulseBankSlope + packetBankSlope));
  return [alongSlope, bankSlope, height];
}

export function swash(x, z, bank, time, strength) {
  if (strength === undefined) strength = 1;
  if (![x, z, bank, time, strength].every(Number.isFinite)) return 0;
  const alongshore = x * crossX + z * crossZ;
  return shoreWaves(alongshore, bank, time, strength)[2];
}

export function swashReach(wind = 0, runup = 1) {
  if (!Number.isFinite(wind) || !Number.isFinite(runup) || wind < 0 || runup < 0) {
    throw new RangeError("wind and run-up must be finite and nonnegative");
  }
  return (0.005 + 0.019 * wind) * runup;
}

export const swashGLSL = [
  "const vec2 basinCross=vec2(basinWind.y,-basinWind.x);",
  "vec2 shoreEnvelope(float d){",
  "  float nearEdge=clamp((d-0.01)/0.17,0.0,1.0);",
  "  float farEdge=clamp((d-2.15)/0.4,0.0,1.0);",
  "  float rise=nearEdge*nearEdge*(3.0-2.0*nearEdge);",
  "  float fade=1.0-farEdge*farEdge*(3.0-2.0*farEdge);",
  "  float riseSlope=(nearEdge>0.0&&nearEdge<1.0)?6.0*nearEdge*(1.0-nearEdge)/0.17:0.0;",
  "  float fadeSlope=(farEdge>0.0&&farEdge<1.0)?-6.0*farEdge*(1.0-farEdge)/0.4:0.0;",
  "  return vec2(rise*fade,riseSlope*fade+rise*fadeSlope);",
  "}",
  "vec3 shoreWaves(vec2 p,float d,float t,float strength){",
  "  if(d<0.01||d>2.55||strength<=0.0)return vec3(0.0);",
  "  float s=dot(p,basinCross);",
  "  float pulsePhase=6.283185307179586*(t/13.2-s/41.0-d/74.0+0.14);",
  "  float pulse=0.5-0.5*cos(pulsePhase);",
  "  float pulseSin=0.5*sin(pulsePhase);",
  "  float pulseBase=0.0105*exp(-d/1.5);",
  "  float pulseHeight=pulseBase*pulse;",
  "  float pulseAlongSlope=pulseBase*pulseSin*(-6.283185307179586/41.0);",
  "  float pulseBankSlope=pulseBase*(pulseSin*(-6.283185307179586/74.0)-pulse/1.5);",
  "  float phase=6.283185307179586*(s/15.5+d/6.8-t/7.5)+0.43;",
  "  float groupPhase=6.283185307179586*(s/44.0+d/19.0-t/14.0)+1.2;",
  "  float carrier=cos(phase);",
  "  float carrierSin=sin(phase);",
  "  float gate=0.52+0.48*cos(groupPhase);",
  "  float gateAlongSlope=-0.48*sin(groupPhase)*(6.283185307179586/44.0);",
  "  float gateBankSlope=-0.48*sin(groupPhase)*(6.283185307179586/19.0);",
  "  float packetBase=0.0082*exp(-d/1.8);",
  "  float packetHeight=packetBase*gate*carrier;",
  "  float packetAlongSlope=packetBase*(gateAlongSlope*carrier-gate*carrierSin*(6.283185307179586/15.5));",
  "  float packetBankSlope=packetBase*(gateBankSlope*carrier-gate*carrierSin*(6.283185307179586/6.8)-gate*carrier/1.8);",
  "  vec2 env=shoreEnvelope(d);",
  "  float h=pulseHeight+packetHeight;",
  "  return strength*vec3(env.x*(pulseAlongSlope+packetAlongSlope),",
  "    env.y*h+env.x*(pulseBankSlope+packetBankSlope),env.x*h);",
  "}"
].join("\n");
