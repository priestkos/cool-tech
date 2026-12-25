// Distances in metres, velocities in m/s. Keep the public shader buffer at
// 18 vec4s even when a frame spans more contacts than it can represent.
export const puffLimit = 18
export const settleTime = 4.2
const saturate = x => Math.max(0, Math.min(1, x))
function ramp(x) {
  const u = saturate(x)
  return u*u*(3 - 2*u)
}

// Advect the centre with near-bed water. Momentum from the contact decays
// faster than the fine particles settle. Split the footprint into a round
// diffusion term and a longer axis parallel to the original impulse.
export function sedimentTrace(event,x,z,t,ux=0,uz=0) {
  const age = t - event.time
  if (!(age > 0 && age < 3.1 && event.silt > 0)) return 0
  const vx = event.vx ?? 0, vz = event.vz ?? 0
  const travel = .16 * age / (age + .17)
  const dx = x - event.x - .5*age*ux - travel*vx
  const dz = z - event.z - .5*age*uz - travel*vz
  const along = dx*vx + dz*vz
  const radius = Math.max(.015, event.radius ?? .085)
  const area = radius*radius + .044*age
  const distance2 = dx*dx + dz*dz - along*along / (.7 + vx*vx + vz*vz)
  const suspended = ramp(age/.12) * ramp((3.1-age)/.95) / (1 + 1.5*age)
  return event.silt * event.strength * suspended * Math.exp(-distance2 / area)
}

export function bedSediment() {
  const data = new Float32Array(puffLimit * 4)
  const count = {value:0}
  const uniforms = {siltCount:count, siltClouds:{value:data}}
  const tracks = Array.from({length:puffLimit}, () => ({born:-Infinity}))
  let steps = 0, remainder = 0

  function clear() {
    steps = remainder = count.value = 0
    data.fill(0)
    for (const track of tracks) track.born = -Infinity
  }

  function stir(now,dt,mode,speed,depth,submerged,from,to,forward) {
    if (!(dt > 0)) return
    const wake = mode === 'boat', foot = mode === 'walk'
    const clearance = depth - (foot ? .36 : wake ? .3 : submerged)
    const coupling = ramp((.7-clearance)/.56) * ramp((depth-.03)/.12)
    const mass = coupling * saturate((speed-.09)/(wake ? 4 : 1.6))
    if (!(mass > .001)) { remainder = 0; return }

    const dx = to.x - from.x, dz = to.y - from.y
    const length = Math.hypot(dx,dz)
    if (!length) return
    const norm = Math.hypot(forward.x,forward.y)
    const u = norm ? forward.x/norm : dx/length
    const v = norm ? forward.y/norm : dz/length
    const spacing = wake ? .9 : foot ? .65 : .75
    const crossings = remainder + length / spacing
    const total = Math.floor(crossings + 1e-9)
    remainder = Math.max(0,crossings-total)
    // Each stroke lifts two vortices. Distribute them along the swept
    // segment at their actual contact times, independent of display rate.
    const retained = Math.min(total,puffLimit/2)
    steps += total - retained
    for (let i=retained-1; i>=0; i--) {
      const back = (remainder+i)*spacing/length
      const offset = (steps%2 ? 1 : -1) * (wake ? 0 : foot ? .12 : .19)
      const trail = wake ? 1.25 : foot ? .08 : .43
      const x = to.x - back*dx - trail*u - offset*v
      const z = to.y - back*dz - trail*v + offset*u
      for (let j=0; j<2; j++) {
        const a = tracks[(2*steps+j)%puffLimit]
        const across = (j ? 1 : -1) * (wake ? .23 : .066)
        a.born = now - back*dt
        a.x = x - v*across
        a.z = z + u*across
        a.dx = -.11*u - 1.8*across*v
        a.dz = -.11*v + 1.8*across*u
        a.mass = .5*mass
      }
      steps++
    }
  }

  function update(now) {
    let n = 0
    for (const a of tracks) {
      const age = now - a.born
      if (!(age >= 0 && age < settleTime)) continue
      const drift = age / (age + .24)
      data[n++] = a.x + drift*a.dx
      data[n++] = a.z + drift*a.dz
      data[n++] = age
      data[n++] = a.mass
    }
    count.value = n / 4
  }

  return {uniforms,clear,stir,update,breakTrack(){remainder=0},stats:()=>({steps,puffs:count.value})}
}

export const sedimentGLSL = /* glsl */`
uniform int siltCount;
uniform vec4 siltClouds[${puffLimit}];
float bedLoad(vec2 p,vec2 velocity,float pixel,float grit){
  float density=0.;
  for(int i=0;i<${puffLimit};i++){
    if(i>=siltCount) break;
    vec4 packet=siltClouds[i];
    float age=packet.z;
    vec2 delta=p-packet.xy-velocity*(.5*age);
    float area=.0064+.044*age;
    float footprint=area+pixel*pixel;
    float fade=smoothstep(.0,.13,age)*(1.-smoothstep(2.5,${settleTime},age));
    float load=packet.w*fade*area/(footprint*(1.+1.5*age));
    density+=load*exp(-dot(delta,delta)*(.8+.7*grit)/footprint);
  }
  return 1.-exp(-3.*density);
}
`
