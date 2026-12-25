import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial, IcosahedronGeometry } from 'three'

// Bounded ballistic spray for turbulent sources and short-lived impacts.
// Time is supplied by the host. Radius fades out at both ends of a flight,
// so no transparent sorting, billboard axes or frame-rate dependent drift.
// `families` trades many lone specks for a few flung ribbons: 6 to 14 drops
// share one launch, then the source rests for an irregular moment. `blend`
// fades them by alpha. Leave it off where a later pass composites water by
// opaque depth: there the drops sink into a muted tone instead.
export function createWaterSpray({emitters=[],budget=512,seed=1,track,families=false,pause=.45,blend=false}={}) {
  if (!Number.isFinite(pause) || pause<0) throw new RangeError('Invalid spray pause')
  if (!Number.isInteger(budget) || budget<1 || budget>16384 || !Array.isArray(emitters))
    throw new RangeError('Invalid spray budget')
  const sources=emitters.map(({x,z,y=0,vx=0,vz=0,radius=.08,speed=1.2,size=.005,fall=false})=>{
    if (![x,y,z,vx,vz,radius,speed,size].every(Number.isFinite) || radius<0 || speed<=0 || size<=0)
      throw new RangeError('Invalid spray source')
    return {x,z,y,vx,vz,radius,speed,size,fall}
  })
  const object=new InstancedMesh(new IcosahedronGeometry(1,0),new MeshBasicMaterial({color:0xe9f3f5}),budget)
  object.instanceMatrix.setUsage(DynamicDrawUsage)
  object.name='WateryJS spray'
  object.count=0
  object.frustumCulled=false
  const tint=new Color()
  const soft=!!(families&&blend)
  if(soft){
    object.geometry.setAttribute('color',new InstancedBufferAttribute(new Float32Array(4*budget),4).setUsage(DynamicDrawUsage))
    Object.assign(object.material,{transparent:true,depthWrite:false,vertexColors:true})
  }
  let state=seed>>>0
  const roll=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const seeds=Array.from({length:budget},(_,i)=>{
    const a=roll()*Math.PI*2
    const l=.29+1.23*roll()
    if(!soft)object.setColorAt(i,tint.setRGB(l*.84,l*.97,l))
    return {x:Math.cos(a),z:Math.sin(a),s:.42+.84*roll(),r:roll(),phase:roll(),size:.37+roll()**2}
  })
  const hits=Array.from({length:6},()=>({start:-Infinity}))
  let cursor=0
  function impact(x,y,z,seconds,strength=1) {
    if (![x,y,z,seconds,strength].every(Number.isFinite) || strength<0 || strength>4)
      throw new RangeError('Invalid spray impact')
    Object.assign(hits[cursor],{x,y,z,start:seconds,strength})
    cursor=(cursor+1)%hits.length
  }
  const tones=families?(soft?object.geometry.getAttribute('color'):object.instanceColor):null
  if(tones&&!soft)tones.setUsage(DynamicDrawUsage)
  // Every family keeps one clock. Its slot holds the longest flight of any
  // source plus the pause, so each burst may pick another source.
  const groups=[]
  if(families&&sources.length){
    const flight=Math.max(...sources.map(s=>s.fall?.62:2.6*s.speed/9.81))
    for(let first=0;first<budget;){
      const count=Math.min(budget-first,6+Math.floor(roll()*9))
      groups.push({first,count,phase:roll(),slot:flight+pause*(.65+.7*roll()),flight})
      first+=count
    }
  }
  // Hash of family and burst number: a seek meets the same burst again.
  const chance=(f,k,n)=>{
    let h=Math.imul(f+1,374761393)^Math.imul(k|0,668265263)^Math.imul(n+(seed|0),1274126177)
    h=Math.imul(h^h>>>13,1103515245);h=Math.imul(h^h>>>16,2246822519)
    return ((h^h>>>13)>>>0)/4294967296
  }
  const launch={x:0,y:0,z:0}, o={x:0,y:0,z:0,vx:0,vy:0,vz:0,duration:0}
  // Opt-in cache of immutable launch responses, 9 doubles per seed:
  // [birth cycle (NaN=empty), valid, x, y, z, vx, vy, vz, duration]. A null result is cached too.
  const cache=track?.cacheLaunch===true&&sources.length>0 ? new Float64Array(budget*9).fill(NaN) : null
  function clear(){
    cache?.fill(NaN)
    for(const hit of hits)hit.start=-Infinity
    cursor=0;object.count=0;object.visible=false
  }
  let n=0,eye=null,focal=0,fade=1,epoch=track?.epoch
  // Flatten a track result (or source) into the work object, with the same defaults as before.
  function resolve(p,s) {
    o.x=p.x;o.y=p.y;o.z=p.z
    if(s.fall){o.vx=p.vx;o.vy=p.vy;o.vz=p.vz;o.duration=p.duration??0}
    else{o.vx=p.vx??s.vx;o.vy=p.speed??s.speed;o.vz=p.vz??s.vz;o.duration=0}
  }
  function droplet(x,y,z,vx,vy,vz,t,size,fallTime=0) {
    const h=t*(vy-4.905*t)
    if (fallTime>0 ? t>=fallTime : h<=0) return
    const wy=vy-9.81*t, px=x+t*vx, py=y+h, pz=z+t*vz
    const life=fallTime>0?Math.min(1,t*9,(fallTime-t)*27):Math.min(1,h*120)
    // Inside the spray, a close drop must never become an opaque shard.
    let maxSize=size
    if(eye){const dx=eye.x-px,dy=eye.y-py,dz=eye.z-pz;maxSize=.00178*Math.max(0,Math.sqrt(dx*dx+dy*dy+dz*dz)-.094)}
    let r=Math.min(size,maxSize)*life
    if(tones){
      // Go before a drop becomes a blinking pixel, and through the last third.
      let seen=fade
      if(eye&&focal){
        const dx=eye.x-px,dy=eye.y-py,dz=eye.z-pz,wide=2*r*focal/Math.max(.05,Math.sqrt(dx*dx+dy*dy+dz*dz))
        seen*=Math.min(1,Math.max(0,(wide-1)/1.1))
      }
      if(seen<.04)return
      const a=tones.array,l=.6+.22*Math.min(1,size/.01)
      if(soft){const i=4*n;a[i]=.9*l;a[i+1]=.97*l;a[i+2]=l;a[i+3]=.9*seen}
      else{const i=3*n,m=l*(.5+.5*seen);a[i]=m*(.8+.09*seen);a[i+1]=m*.97;a[i+2]=m}
      r*=soft?.7+.3*fade:.35+.65*fade
    }
    if(r<=.00001)return
    const len=Math.sqrt(vx*vx+wy*wy+vz*vz), inv=1/(len||1)
    // Rotation taking +Y to the velocity, times the stretched radius.
    // The quaternion has no Y component. An exact reversal uses +Z.
    let qx=vz*inv,qz=-vx*inv,qw=1+wy*inv
    if(qw<Number.EPSILON){qx=0;qz=1;qw=0}
    const q=2/(qx*qx+qz*qz+qw*qw), sy=r*(1.10+.42*len)
    const xx=qx*qx*q,xz=qx*qz*q,zz=qz*qz*q,wx=qw*qx*q,wz=qw*qz*q
    const e=object.instanceMatrix.array, i=n++*16
    e[i]=(1-zz)*r;e[i+1]=wz*r;e[i+2]=xz*r;e[i+3]=0
    e[i+4]=-wz*sy;e[i+5]=(1-xx-zz)*sy;e[i+6]=wx*sy;e[i+7]=0
    e[i+8]=xz*r;e[i+9]=-wx*r;e[i+10]=(1-xx)*r;e[i+11]=0
    e[i+12]=px;e[i+13]=py;e[i+14]=pz;e[i+15]=1
  }
  function burst(hit,dt,scale) {
    // Four uneven tongues instead of a ring of specks.
    const turn=hit.start*7.3
    for(let j=0;j<30&&n<budget;j++){
      const f=j%4,d=seeds[j%budget],g=seeds[(f+31)%budget],age=dt-.05*g.phase-.018*d.r
      if(age<=0)continue
      const a=turn+f*1.71+g.phase+.3*(d.phase-.5),speed=(.28+.6*g.r)*scale*(.9+.2*d.r)
      const vy=1.5*(.55+.6*g.phase)*scale*(.9+.2*d.phase)
      fade=Math.min(1,3*Math.max(0,1-age*9.81/(2*vy)))
      droplet(hit.x+.024*d.x,hit.y,hit.z+.024*d.z,Math.cos(a)*speed,vy,Math.sin(a)*speed,age,
        .0062*(j<4?1.7:.6+.5*d.r)*scale)
    }
  }
  function family(g,f,seconds) {
    const cycle=seconds/g.slot+g.phase,k=Math.floor(cycle)
    const source=sources[Math.floor(chance(f,k,1)*sources.length)]
    const born=(k-g.phase+chance(f,k,2)*(1-g.flight/g.slot))*g.slot,age=seconds-born
    if(age<=0||age>g.flight)return
    const c=f*9
    if(!cache||cache[c]!==k){
      const origin=track?track(source,born,launch):source
      if(origin)resolve(origin,source)
      if(cache){
        cache[c]=k;cache[c+1]=origin?1:0
        if(origin){
          cache[c+2]=o.x;cache[c+3]=o.y;cache[c+4]=o.z;cache[c+5]=o.vx;cache[c+6]=o.vy;cache[c+7]=o.vz;cache[c+8]=o.duration
        }
      }
      if(!origin)return
    }else if(!cache[c+1])return
    else{o.x=cache[c+2];o.y=cache[c+3];o.z=cache[c+4];o.vx=cache[c+5];o.vy=cache[c+6];o.vz=cache[c+7];o.duration=cache[c+8]}
    const turn=2*Math.PI*chance(f,k,3),lift=.72+.45*chance(f,k,4),reach=chance(f,k,5)
    const sx=Math.cos(turn)*source.radius*reach,sz=Math.sin(turn)*source.radius*reach
    const spread=source.fall?.05+.14*reach:o.vy*(.1+.32*reach)
    for(let j=g.first;j<g.first+g.count&&n<budget;j++){
      const d=seeds[j],lead=j===g.first
      // Members follow within a twentieth of a second: a torn ribbon.
      const t=age-(lead?0:.05*d.phase)
      if(t<=0)continue
      const vy=source.fall?o.vy+.12*(d.s-.8):o.vy*lift*(.86+.28*d.r)
      const end=Math.min(g.flight,source.fall?o.duration:2*vy/9.81)
      fade=Math.min(1,3*Math.max(0,1-t/end))
      droplet(o.x+sx+.018*d.x,o.y,o.z+sz+.018*d.z,
        o.vx+spread*(Math.cos(turn)+.4*d.x),vy,o.vz+spread*(source.fall?.6+.4*d.z:Math.sin(turn)+.4*d.z),
        t,source.size*(lead?1.9:.75+.6*d.r),source.fall?end:0)
    }
  }
  // `height` is the output height in pixels. Only families use it, to fade
  // drops that would cover less than about two of them.
  function update(seconds,camera,height=1080) {
    if (!Number.isFinite(seconds)) throw new RangeError('Invalid spray time')
    // A source may change for another reason than time, see track.epoch.
    if(cache&&track.epoch!==epoch){cache.fill(NaN);epoch=track.epoch}
    n=0;eye=camera?.position??null;focal=.5*height*(camera?.projectionMatrix?.elements[5]??0);fade=1
    for (const hit of hits) {
      const dt=seconds-hit.start
      if (dt<0 || dt>1.3) continue
      const scale=Math.sqrt(hit.strength)
      if(tones){burst(hit,dt,scale);continue}
      for(let j=0;j<68 && n<budget;j++) {
        const d=seeds[j%budget], age=dt-.071*d.phase
        if(age<=0)continue
        const radial=(.32+.83*d.r)*scale
        droplet(hit.x+.024*d.x,hit.y,hit.z+.024*d.z,d.x*radial,1.56*d.s*scale,d.z*radial,age,.0054*d.size*scale)
      }
    }
    if(tones) for(let f=0;f<groups.length;f++) family(groups[f],f,seconds)
    else if(sources.length) for(let j=n;j<budget;j++) {
      const d=seeds[j], source=sources[j%sources.length]
      const vy=source.speed*d.s, duration=source.fall ? .52+d.r*.08 : 2*vy/9.81
      const cycle=seconds/duration+d.phase
      const travel=source.radius*d.r, lateral=vy*(.12+.55*d.phase)
      const age=(cycle-Math.floor(cycle))*duration
      if(cache){
        // Use the birth cycle so every seek reconstructs the same launch instant.
        const k=Math.floor(cycle), c=j*9
        if(cache[c]!==k){
          const origin=track(source,(k-d.phase)*duration,launch)
          cache[c]=k;cache[c+1]=origin?1:0
          if(origin){
            resolve(origin,source)
            cache[c+2]=o.x;cache[c+3]=o.y;cache[c+4]=o.z;cache[c+5]=o.vx;cache[c+6]=o.vy;cache[c+7]=o.vz;cache[c+8]=o.duration
          }
        }
        if(!cache[c+1])continue
        o.x=cache[c+2];o.y=cache[c+3];o.z=cache[c+4];o.vx=cache[c+5];o.vy=cache[c+6];o.vz=cache[c+7];o.duration=cache[c+8]
      }else{
        const origin=track ? track(source,seconds-age,launch) : source
        if(!origin)continue
        resolve(origin,source)
      }
      if(source.fall){
        const spread=.068+.31*d.r
        droplet(o.x+d.x*travel,o.y,o.z+d.z*travel,
          o.vx+spread*d.x,o.vy+.16*(d.s-.57),o.vz+spread*(.55+d.z),age,source.size*d.size,o.duration)
        continue
      }
      droplet(o.x+d.x*travel,o.y,o.z+d.z*travel,
        o.vx+d.x*lateral,o.vy*d.s,o.vz+d.z*lateral,age,source.size*d.size)
    }
    object.count=n
    object.visible=n>0
    if(n){
      object.instanceMatrix.needsUpdate=true
      if(tones)tones.needsUpdate=true
    }
  }
  function dispose() { object.removeFromParent();object.dispose();object.material.dispose();object.geometry.dispose() }
  return {object,impact,update,clear,dispose}
}
