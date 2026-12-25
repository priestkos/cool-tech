// Quaternius · Universal Animation Library 2, CC0 1.0, UAL2_RM.
// Walk_Fwd_Loop at 30 Hz, samples 14–28. Right ankle relative to heel
// strike, ball → toe pitch and ankle → knee, remapped to +X forward, +Y up.
// Stretch the plant for inspection and constrain the boot to the yielding ice.
const keys = [
  [-0.36581,0.16797,-0.0001,-0.57007,0.19189,0.38377,0.01865],
  [-0.28277,0.13362,-0.00011,-0.26099,0.13734,0.40655,0.01753],
  [-0.20824,0.09648,-0.0001,-0.00203,0.0815,0.42137,0.0162],
  [-0.14263,0.06039,-0.00007,0.19891,0.02563,0.42845,0.0149],
  [-0.08601,0.02944,-0.00004,0.34215,-0.02885,0.42829,0.01378],
  [-0.03847,0.00782,-0.00001,0.42793,-0.07687,0.42235,0.01276],
  [-0.0001,-0.0003,0,0.45651,-0.0913,0.41952,0.01086],
  [0.00104,0.00007,-0.00003,0.40904,-0.03487,0.42801,0.00702],
  [0.00243,0.00111,-0.00014,0.29582,0.0039,0.42945,0.00363],
  [0.00434,0.00266,-0.0003,0.16077,0.03341,0.42818,0.00055],
  [0.00684,0.00449,-0.00053,0.04755,0.05633,0.42576,-0.00218],
  [0.0096,0.00671,-0.00081,0,0.07473,0.42291,-0.00453],
  [0.01238,0.00932,-0.00116,0,0.08971,0.41996,-0.00653],
  [0.01538,0.0122,-0.00156,0,0.10174,0.41717,-0.0082],
  [0.01856,0.01522,-0.00201,0,0.11138,0.41467,-0.00958]
]
const s = x => Math.max(0, Math.min(1, x))
export const heelStrike = .72, toeStrike = 1.19
export function stride(t) {
  const retract = s((t-3.08)/.91)
  const frame = Math.min(13.999, t < heelStrike ? 2+4*s(t/heelStrike) : 6+(t-heelStrike)*5/(toeStrike-heelStrike))
  const f = Math.max(1,frame - retract*retract*11)
  const j = Math.floor(f), a = f-j
  const get = k => {
    const p = keys[j-1][k], q = keys[j][k], r = keys[j+1][k], w = keys[Math.min(j+2,keys.length-1)][k]
    return q+.5*a*((r-p)+a*((2*p-5*q+4*r-w)+a*(3*(q-r)+w-p)))
  }
  const pitch = Math.max(0,get(3)*.84)
  const footX = -.23+Math.min(.004,get(0))-.17*retract*retract
  const lift = Math.max(0,get(1)-.004)*(1-s((t-.58)/.14))+.18*retract*retract
  return {x:footX, y:lift, z:get(2), pitch, knee:[get(4),get(5),get(6)]}
}
