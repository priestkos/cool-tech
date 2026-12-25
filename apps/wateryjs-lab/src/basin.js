import { solveShoaling } from './shoaling.js'

const reference = 2 * Math.PI / 4.8
const gridSize = (span,cell) => Math.min(256, Math.max(2, 1 + Math.ceil(span / cell)))
function interpolate(field,i,stride,u,v) {
  const j = i + stride
  const a = field[i] + u * (field[i+1] - field[i])
  const b = field[j] + u * (field[j+1] - field[j])
  return a + v * (b-a)
}

// Wind enters at minZ. Track distance since the last obstruction, with
// a penalty for carrying a shadow sideways. Integrate the excess phase
// gradient downwind in the same sweep. Sample only the resulting chart.
export function basinChart(options) {
  const {minX,maxX,minZ,maxZ,depthAt,cell=.36,recovery=39} = options ?? {}
  const width = maxX - minX, length = maxZ - minZ
  if (![minX,maxX,minZ,maxZ,width,length,cell,recovery].every(Number.isFinite) ||
      !(width>0 && length>0 && cell>0 && recovery>0) || typeof depthAt !== 'function')
    throw new RangeError('Expected finite basin bounds, positive spacing, recovery and a depth sampler')

  const nx = gridSize(width,cell), nz = gridSize(length,cell)
  const dx = width/(nx-1), dz = length/(nz-1)
  const depth = new Float32Array(nx*nz)
  const phase = new Float32Array(nx*nz)
  const exposure = new Float32Array(nx*nz)
  const rate = new Float64Array(nx)
  let last = new Float64Array(nx).fill(recovery), next = new Float64Array(nx)
  let change = 0

  for (let row=0; row<nz; row++) {
    for (let col=0; col<nx; col++) {
      const i = row*nx+col
      const d = depthAt(minX+col*dx,minZ+row*dz)
      if (!Number.isFinite(d)) throw new RangeError('Expected finite depth at each chart point')
      depth[i] = d
      let extra = 0
      if (d > 0) {
        const {k,gain} = solveShoaling(Math.max(.01,d),reference)
        // Breaker dissipation caps the phase gradient in the last shallows.
        extra = Math.min(.95,Math.max(0,k/reference-1)) * Math.min(1,d/.12)
        const left = col ? last[col-1] : recovery
        const right = col+1<nx ? last[col+1] : recovery
        next[col] = Math.min(recovery, dz + Math.min(last[col], Math.min(left,right)+2*dx))
        const f = next[col]/recovery
        exposure[i] = f*f*(3-2*f) * Math.min(1,gain)
        change = Math.max(change, Math.abs(k*Math.tanh(k*Math.max(.01,d))/reference-1))
      } else next[col] = 0
      if (row) phase[i] = phase[i-nx] + .5*dz*(rate[col]+extra)
      rate[col] = extra
    }
    const swap = last
    last = next
    next = swap
  }

  function sample(x,z,out) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new RangeError('Expected finite sample coordinates')
    out ??= []
    const gx = Math.min(nx-1,Math.max(0,(x-minX)/dx))
    const gz = Math.min(nz-1,Math.max(0,(z-minZ)/dz))
    const ix = Math.min(nx-2,Math.floor(gx)), iz = Math.min(nz-2,Math.floor(gz))
    const i = ix+nx*iz, u = gx-ix, v = gz-iz
    const water = interpolate(depth,i,nx,u,v)>0
    out[0] = water ? interpolate(phase,i,nx,u,v) : 0
    out[1] = water ? interpolate(exposure,i,nx,u,v) : 0
    return out
  }
  return {sample,stats:{nx,nz,cell:Math.max(dx,dz),cycles:1,change}}
}
