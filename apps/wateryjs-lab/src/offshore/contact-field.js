// Local contact field around a hull, in the frame of the moving water.
//
// The grid content travels with the water (`flow`, m/s). It is shifted by
// whole cells and the remaining fraction is passed to the shader, so foam
// is carried without numerical diffusion. Inside the water frame a damped
// wave equation radiates the disturbance of the hull (pile-up, reflection,
// drawdown); solid cells reflect it. Foam and entrained air are bounded
// scalars with exponential decay and slight diffusion. Memory is fixed at
// construction. Metres and seconds.

export function createContactField({
  minX = -32, minZ = -30, width = 104, depth = 60, cell = 0.5, speed = 5, damping = 0.28,
  flow = [0, 0], foamLife = 7.5, airLife = 2.6, diffusion = 0.03, sponge = 7, range = 1.6,
  viscosity = 0.24
} = {}) {
  if (![minX, minZ, width, depth, cell, speed, damping, foamLife, airLife, viscosity].every(Number.isFinite) || viscosity < 0 ||
      cell <= 0 || width <= cell * 4 || depth <= cell * 4 || speed <= 0 || foamLife <= 0 || airLife <= 0)
    throw new RangeError('Invalid contact field')
  const columns = Math.round(width / cell), rows = Math.round(depth / cell)
  const count = columns * rows
  if (count > 1 << 18) throw new RangeError('Contact field too large')
  const h = new Float32Array(count), v = new Float32Array(count)
  const foam = new Float32Array(count), air = new Float32Array(count)
  const ux = new Float32Array(count), uz = new Float32Array(count)
  const mx = new Float32Array(count), mz = new Float32Array(count)
  const tmp = new Float32Array(count), tmp2 = new Float32Array(count)
  const solid = new Uint8Array(count)
  const first=new Int32Array(rows+4),last=new Int32Array(rows+4)
  const absorb = new Float32Array(count)
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
    const e = Math.min(i, j, columns - 1 - i, rows - 1 - j) * cell
    absorb[j * columns + i] = e < sponge ? 3.2 * (1 - e / sponge) ** 2 : 0
  }
  const fx = flow[0], fz = flow[1]
  let shiftX = 0, shiftZ = 0, travelX = 0, travelZ = 0, steps = 0
  // Content revision: bumped once per public call that may change pack()
  // output, never per cell. Monotonic across reset() (unlike `steps`), so
  // equal revisions imply identical packed bytes for API-driven changes.
  let revision = 0

  function shift(di, dj) {
    // All six layers translate by the same integral texel offset. Move
    // contiguous rows in place, then clear the strips just uncovered.
    const delta = dj*columns+di
    for (const a of [h,v,foam,air,ux,uz]) {
      if (Math.abs(di)>=columns||Math.abs(dj)>=rows) { a.fill(0); continue }
      if (delta>0) a.copyWithin(delta,0,count-delta)
      else if (delta<0) a.copyWithin(0,-delta)
      const lo = Math.max(0,dj)*columns, hi = Math.min(rows,rows+dj)*columns
      if (lo) a.fill(0,0,lo)
      if (hi<count) a.fill(0,hi)
      if (di>0) for(let k=lo;k<hi;k+=columns)a.fill(0,k,k+di)
      if (di<0) for(let k=lo+columns;k<=hi;k+=columns)a.fill(0,k+di,k)
    }
  }
  const fracX = () => travelX - shiftX * cell
  const fracZ = () => travelZ - shiftZ * cell

  // Fractional cell coordinates of a world point in the moving water frame.
  function locate(x, z, out) {
    out[0] = (x - minX - fracX()) / cell - 0.5
    out[1] = (z - minZ - fracZ()) / cell - 0.5
    return out
  }
  const at = [0, 0]

  /** Mark solid cells from a predicate inside a world bounding box. */
  function setSolid(inside, x0, z0, x1, z1) {
    revision++ // zeroes state in newly solid cells
    solid.fill(0)
    locate(x0, z0, at)
    const i0 = Math.max(0, Math.floor(at[0])), j0 = Math.max(0, Math.floor(at[1]))
    locate(x1, z1, at)
    const i1 = Math.min(columns - 1, Math.ceil(at[0])), j1 = Math.min(rows - 1, Math.ceil(at[1]))
    const ox = minX + fracX() + 0.5 * cell, oz = minZ + fracZ() + 0.5 * cell
    let n = 0
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (inside(ox + i * cell, oz + j * cell)) { const k = j * columns + i; solid[k] = 1; h[k] = 0; v[k] = 0; foam[k] = 0; air[k] = 0; ux[k] = 0; uz[k] = 0; n++ }
    }
    return n
  }

  function deposit(c, f, rise, froth, bubbles, vx, vz) {
    if (solid[c] || !f) return
    h[c] += rise * f
    const jet = (froth+bubbles)*f
    if (jet>0) {
      const mix = jet/(foam[c]+air[c]+jet)
      ux[c]+=(vx-ux[c])*mix
      uz[c]+=(vz-uz[c])*mix
    }
    foam[c] = Math.min(1.6, foam[c] + froth * f)
    air[c] = Math.min(1.6, air[c] + bubbles * f)
  }

  // Point impulses keep the narrow bilinear kernel, e.g. a drop re-entering.
  function splat(x, z, rise = 0, froth = 0, bubbles = 0, vx = 0, vz = 0) {
    locate(x, z, at)
    const i = Math.floor(at[0]), j = Math.floor(at[1])
    if (i < 0 || j < 0 || i >= columns - 1 || j >= rows - 1) return false
    const u = at[0] - i, w = at[1] - j, k = j * columns + i
    revision++
    deposit(k,(1-u)*(1-w),rise,froth,bubbles,vx,vz)
    deposit(k+1,u*(1-w),rise,froth,bubbles,vx,vz)
    deposit(k+columns,(1-u)*w,rise,froth,bubbles,vx,vz)
    deposit(k+columns+1,u*w,rise,froth,bubbles,vx,vz)
    return true
  }

  // Integrate a finite waterline segment rather than injecting a row of
  // point sources. Quadrature spacing <= half a cell resolves the footprint.
  // Cubic B-splines are C2 across lattice crossings and partition unity.
  const wx = new Float64Array(4), wz = new Float64Array(4)
  function basis(t, a) {
    const w=1-t
    a[0]=w*w*w/6; a[1]=2/3-t*t*(1-.5*t)
    a[2]=2/3-w*w*(1-.5*w); a[3]=t*t*t/6
  }
  function line(x,z,nx,nz,ds,rise,froth,bubbles,vx,vz) {
    const samples=Math.max(1,Math.ceil(ds*2/cell))
    let drew=false
    for(let s=0;s<samples;s++){
      const offset=ds*((s+.5)/samples-.5)
      locate(x-nz*offset,z+nx*offset,at)
      const i=Math.floor(at[0]),j=Math.floor(at[1])
      if(i<1||j<1||i>=columns-2||j>=rows-2)continue
      basis(at[0]-i,wx);basis(at[1]-j,wz)
      const origin=(j-1)*columns+i-1
      let wet=0
      for(let b=0;b<4;b++)for(let a=0;a<4;a++)
        if(!solid[origin+b*columns+a]) wet+=wx[a]*wz[b]
      if(wet<.08)continue
      const gain=1/(samples*wet)
      drew=true
      for(let b=0;b<4;b++)for(let a=0;a<4;a++)
        deposit(origin+b*columns+a,wx[a]*wz[b]*gain,rise,froth,bubbles,vx,vz)
    }
    if(drew)revision++
  }

  function advance(dt, boundary) {
    if (!(dt > 0 && dt <= 0.1)) throw new RangeError('Invalid contact step')
    revision++
    travelX += fx * dt; travelZ += fz * dt
    const di = Math.floor(fracX() / cell), dj = Math.floor(fracZ() / cell)
    if (di || dj) { shift(di, dj); shiftX += di; shiftZ += dj }
    if (boundary) boundary()
    const c2 = speed * speed / (cell * cell)
    // Explicit viscosity on velocity damps the grid-scale ringing most
    // strongly, preserving the longer waves travelling away from the hull.
    const nu = Math.min(.09, viscosity*dt/(cell*cell))
    // Wave equation in the water frame. Solid neighbours reflect (Neumann).
    const lastRow = (rows - 1) * columns
    for (let row = columns; row < lastRow; row += columns) {
      const end = row + columns - 1
      for (let k = row + 1; k < end; k++) {
        if (solid[k]) continue
        const c = h[k], vk = v[k]
        if ((solid[k - 1] | solid[k + 1] | solid[k - columns] | solid[k + columns]) === 0) {
          tmp[k] = dt * (c2 * (h[k - 1] + h[k + 1] + h[k - columns] + h[k + columns] - 4 * c) - (damping + absorb[k]) * vk) +
            nu * (v[k - 1] + v[k + 1] + v[k - columns] + v[k + columns] - 4 * vk)
        } else {
          const kl = solid[k - 1] ? k : k - 1, kr = solid[k + 1] ? k : k + 1
          const kd = solid[k - columns] ? k : k - columns, ku = solid[k + columns] ? k : k + columns
          tmp[k] = dt * (c2 * (h[kl] + h[kr] + h[kd] + h[ku] - 4 * c) - (damping + absorb[k]) * vk) +
            nu * (v[kl] + v[kr] + v[kd] + v[ku] - 4 * vk)
        }
      }
    }
    const negRange = -range
    for (let row = columns; row < lastRow; row += columns) {
      const end = row + columns - 1
      for (let k = row + 1; k < end; k++) {
        if (solid[k]) continue
        const vk = Math.fround(v[k] + tmp[k])
        v[k] = vk
        let hk = Math.fround((h[k] + dt * vk) * (1 - absorb[k] * dt * 0.5))
        if (hk > range) hk = range
        else if (hk < negRange) hk = negRange
        h[k] = hk
      }
    }
    // The grid itself is already following the current. Move the aerated
    // film relative to it with the impulse received from the hull. A parcel
    // hitting a wall keeps its tangential flux. Transfer its momentum along
    // with its mass, with a separate relaxation time for the impulse.
    tmp.fill(0); tmp2.fill(0); mx.fill(0); mz.fill(0)
    const drag = Math.exp(-dt/1.26), transport = dt/cell
    // A nonempty parcel can transfer film one cell and diffuse another.
    // Mark its span once while reading the old state in deposit order.
    first.fill(columns);last.fill(0)
    for (let j = 1; j < rows - 1; j++) for (let i = 1; i < columns - 1; i++) {
      const k=j*columns+i
      if(solid[k])continue
      const f=foam[k], a=air[k], mass=f+a
      if(mass<1e-6){
        if(f||a||ux[k]||uz[k])foam[k]=air[k]=ux[k]=uz[k]=0
        continue
      }
      if(first[j+2]===columns)first[j+2]=i
      last[j+2]=i
      const u=ux[k], w=uz[k]
      const x=k+(u<0?-1:1), z=k+(w<0?-columns:columns)
      const du=solid[x]?0:Math.abs(u), dw=solid[z]?0:Math.abs(w)
      const s=Math.min(transport,.96/Math.max(1e-5,du+dw))
      const qx=du*s, qz=dw*s, stay=1-qx-qz
      tmp[k]+=f*stay;tmp2[k]+=a*stay;mx[k]+=mass*stay*u;mz[k]+=mass*stay*w
      tmp[x]+=f*qx;tmp2[x]+=a*qx;mx[x]+=mass*qx*u;mz[x]+=mass*qx*w
      tmp[z]+=f*qz;tmp2[z]+=a*qz;mx[z]+=mass*qz*u;mz[z]+=mass*qz*w
    }
    const kf = Math.exp(-dt / foamLife), ka = Math.exp(-dt / airLife)
    const s = Math.min(0.12, diffusion * dt / (cell * cell))
    for (let j=1;j<rows-1;j++){
      const lo=Math.max(1,Math.min(first[j],first[j+1],first[j+2],first[j+3],first[j+4])-2)
      const hi=Math.min(columns-2,Math.max(last[j],last[j+1],last[j+2],last[j+3],last[j+4])+2)
      for(let k=j*columns+lo,end=j*columns+hi;k<=end;k++){
        if (solid[k]) continue
        const f=tmp[k],a=tmp2[k],inv=drag/Math.max(f+a,1e-5)
        ux[k]=mx[k]*inv;uz[k]=mz[k]*inv
        const l=solid[k-1]?k:k-1, r=solid[k+1]?k:k+1
        const d=solid[k-columns]?k:k-columns, t=solid[k+columns]?k:k+columns
        foam[k]=Math.min(1.6,(f+s*(tmp[l]+tmp[r]+tmp[d]+tmp[t]-4*f))*kf)
        air[k]=Math.min(1.6,(a+2*s*(tmp2[l]+tmp2[r]+tmp2[d]+tmp2[t]-4*a))*ka)
      }
    }
    steps++
  }

  function sample(x, z, out = {}) {
    locate(x, z, at)
    const i = Math.floor(at[0]), j = Math.floor(at[1])
    if (i < 0 || j < 0 || i >= columns - 1 || j >= rows - 1) { out.h = 0; out.foam = 0; out.air = 0; return out }
    const u = at[0] - i, w = at[1] - j, k = j * columns + i
    const mix = a => (a[k] * (1 - u) + a[k + 1] * u) * (1 - w) + (a[k + columns] * (1 - u) + a[k + columns + 1] * u) * w
    out.h = mix(h); out.foam = mix(foam); out.air = mix(air)
    return out
  }

  // RGBA8: R/G a 16-bit linear height (filtering commutes with the split),
  // B foam, A entrained air. Edges fade to zero in the shader.
  // `ahead` (s) carries the height on from the last step at its own rate.
  // A caller may lay height, foam and air over the film for the picture
  // only; the simulated state never sees them.
  let over = null
  function overlay() {
    if (!over) {
      const lift = new Float32Array(count), extraFoam = new Float32Array(count), extraAir = new Float32Array(count)
      over = { lift, foam: extraFoam, air: extraAir, clear() { lift.fill(0); extraFoam.fill(0); extraAir.fill(0) } }
    }
    return over
  }
  function pack(bytes, ahead = 0) {
    for (let k = 0, o = 0; k < count; k++, o += 4) {
      const e = (Math.min(1, Math.max(0, (h[k] + v[k] * ahead + (over ? over.lift[k] : 0)) / range * 0.5 + 0.5)) * 65535 + 0.5) | 0
      bytes[o] = e >> 8
      bytes[o + 1] = e & 255
      bytes[o + 2] = Math.min(255, (foam[k] + (over ? over.foam[k] : 0)) * 160 + 0.5)
      bytes[o + 3] = Math.min(255, (air[k] + (over ? over.air[k] : 0)) * 160 + 0.5)
    }
    return bytes
  }

  function totals() {
    let froth = 0, bubbles = 0, energy = 0
    const area = cell * cell
    for (let k = 0; k < count; k++) {
      froth += Math.min(1, foam[k]) * area
      bubbles += Math.min(1, air[k]) * area
      energy += 0.5 * 9.81 * 1025 * h[k] * h[k] * area
    }
    return { foamArea: froth, airArea: bubbles, waveEnergy: energy }
  }

  function reset() {
    h.fill(0); v.fill(0); foam.fill(0); air.fill(0); solid.fill(0)
    ux.fill(0); uz.fill(0)
    shiftX = shiftZ = 0; travelX = travelZ = 0; steps = 0
    revision++
  }

  // Copy mutable grid and frame state once; restore in place while keeping
  // revision strictly monotonic so cached textures always invalidate.
  function checkpoint() {
    const snap = {
      h: new Float32Array(h), v: new Float32Array(v),
      foam: new Float32Array(foam), air: new Float32Array(air),
      ux: new Float32Array(ux), uz: new Float32Array(uz),
      solid: new Uint8Array(solid),
      shiftX, shiftZ, travelX, travelZ, steps
    }
    return () => {
      h.set(snap.h); v.set(snap.v); foam.set(snap.foam); air.set(snap.air)
      ux.set(snap.ux); uz.set(snap.uz); solid.set(snap.solid)
      shiftX = snap.shiftX; shiftZ = snap.shiftZ
      travelX = snap.travelX; travelZ = snap.travelZ
      steps = snap.steps
      revision++
    }
  }

  return {
    columns, rows, cell, minX, minZ, width: columns * cell, depth: rows * cell, range,
    h, v, foam, air, solid, bytes: count * 4,
    get steps() { return steps },
    get revision() { return revision },
    // Shader rectangle: origin of the moving content and inverse extent.
    rect(out = [0, 0, 0, 0]) {
      out[0] = minX + fracX(); out[1] = minZ + fracZ()
      out[2] = 1 / (columns * cell); out[3] = 1 / (rows * cell)
      return out
    },
    overlay, touch() { revision++ },
    locate, setSolid, splat, line, advance, sample, pack, totals, reset, checkpoint
  }
}
