// Host physics adapter in metres, kilograms and seconds. Poses are supplied
// by the game. This module returns the wrench about the supplied origin and
// sends each physical entry to the water, spray and listener just once.
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const ramp=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const finite=Number.isFinite
const kinds=['step','splash','break','split','release','jet']
function check(ok,msg){if(!ok)throw new RangeError(msg)}

// Integrate just the liquid intersected by the body. Under a breaker or
// bridge the first solid floor can lie well below the upper water sheet.
function sampleColumn(water,x,z,lowerY,height,t,q,col,out,bed){
  q.vy=q.layers=q.iceThickness=0;q.bed=q.floor=q.material=undefined
  water.query(x,z,q,t)
  const ground=bed&&q.valid?bed(x,z):q.bed??(q.depth!=null?q.surface-q.depth:-Infinity)
  const upperY=lowerY+height
  let depth=0,span=0,surface=q.surface,bodyId=q.bodyId
  let vx=q.vx??0,vy=q.vy??0,vz=q.vz??0
  if(q.valid&&(q.layers>1||q.iceThickness>0||q.material==='ice')&&typeof water.columnAt==='function'){
    let y=Math.max(lowerY,ground),sx=0,sy=0,sz=0
    // Each wet segment has at most one preceding dry gap. At an exact
    // boundary the layer beginning there wins, no epsilon step required.
    const limit=Math.min(512,2*q.layers+4)
    for(let i=0;i<limit&&y<upperY&&y<q.surface;i++){
      col.vy=0
      water.columnAt(x,y,z,t,col)
      const top=col.ceiling
      if(!(top>y))break
      if(col.wet&&col.medium!=='ice'){
        const d=Math.min(upperY,top)-Math.max(y,col.floor??y)
        if(d>0){
          if(!depth){
            surface=top;bodyId=col.bodyId??bodyId;span=top-(col.floor??y)
          }
          depth+=d
          sx+=(col.vx??0)*d;sy+=(col.vy??0)*d;sz+=(col.vz??0)*d
        }
      }
      y=top
    }
    if(depth>0){vx=sx/depth;vy=sy/depth;vz=sz/depth}
  }else if(q.valid&&q.wet&&q.material!=='ice'&&finite(q.surface)){
    const bottom=Math.max(ground,q.floor??-Infinity)
    span=q.surface-bottom
    depth=Math.max(0,Math.min(upperY,q.surface)-Math.max(lowerY,bottom))
  }
  out.depth=depth;out.surface=surface;out.vx=vx;out.vy=vy;out.vz=vz
  out.bodyId=bodyId;out.span=span;out.ground=q.valid?ground:Infinity
}

/** Sample the vertical balance of a hull at four waterline stations.
 * y is the world height of its keel midpoint. yaw is measured from +Z
 * towards +X. Positive pitch raises the bow, positive roll the starboard.
 * This is a pressure/drag quadrature, not a second rigid body integrator.
 */
export function createBuoyancy(water,{width,length,draft,coefficient=.73,density=1000,drag=.85}={}){
  check(water?.query&&[width,length,draft,coefficient,density,drag].every(finite)&&width>0&&length>0&&draft>0&&
    coefficient>0&&coefficient<=1&&density>0&&drag>=0,'Invalid buoyancy footprint')
  const stations=Array.from({length:4},()=>({})),q={},col={},sampled={}
  const area=width*length*coefficient*.25
  const side=width/Math.sqrt(12),end=length/Math.sqrt(12)
  function sample({x,y,z,yaw=0,pitch=0,roll=0,vx=0,vy=0,vz=0,wx=0,wy=0,wz=0},seconds,out={}){
    check([x,y,z,yaw,pitch,roll,vx,vy,vz,wx,wy,wz,seconds].every(finite),'Invalid hull pose')
    let fx=0,fy=0,fz=0,mx=0,my=0,mz=0,volume=0,wet=0
    const c=Math.cos(yaw),s=Math.sin(yaw),cr=Math.cos(roll),sr=Math.sin(roll),cp=Math.cos(pitch),sp=Math.sin(pitch)
    for(let i=0;i<4;i++){
      const lateral=(i&1?1:-1)*side,along=(i&2?1:-1)*end
      const u=lateral*cr,v=along*cp-lateral*sr*sp
      const dx=c*u+s*v,dz=c*v-s*u,dy=along*sp+lateral*sr*cp
      const p=stations[i]
      p.x=x+dx;p.z=z+dz;p.y=y+dy
      sampleColumn(water,p.x,p.z,p.y,draft,seconds,q,col,sampled)
      p.height=sampled.surface;p.id=sampled.bodyId
      p.submerged=sampled.depth
      p.grounded=q.valid&&p.y<sampled.ground
      p.u=vx+wy*dz-wz*dy-sampled.vx;p.v=vz+wx*dy-wy*dx-sampled.vz
      p.w=vy+wz*dx-wx*dz-sampled.vy
      const d=p.submerged
      p.forceY=0
      if(!(d>0))continue
      wet++
      const displaced=area*d
      volume+=displaced
      // Vertical component integrates hydrostatic pressure. Crossflow
      // and normal damping operate on the wet projected areas only.
      const resistance=-.5*density*drag*Math.hypot(p.u,p.v)*d
      const across=p.u*c-p.v*s,forward=p.u*s+p.v*c
      const a=resistance*across*length*.25,b=resistance*forward*width*.25
      const fX=a*c+b*s,fZ=b*c-a*s
      const fY=9.81*density*displaced-.5*density*drag*area*p.w*Math.abs(p.w)*ramp(0,draft*.3,d)
      p.forceY=fY
      fx+=fX;fy+=fY;fz+=fZ
      mx+=dy*fZ-dz*fY;my+=dz*fX-dx*fZ;mz+=dx*fY-dy*fX
    }
    out.fx=fx;out.fy=fy;out.fz=fz;out.mx=mx;out.my=my;out.mz=mz
    out.volume=volume;out.wet=wet;out.stations=stations
    return out
  }
  return {sample,stations}
}

/** lowerY is the moving bottom of a contact volume. Samples may also
 * carry explicit m/s velocities. Hosts supply sediment mobility in 0..1
 * (stone to loose mud), independently of the visible water material.
 */
export function createWaterInteractions({water,bed,mobility,emit,spray,listener,displace=true}={}){
  if(typeof water?.query!=='function'||typeof water?.disturb!=='function'||
    (bed!=null&&typeof bed!=='function')||!(mobility==null||typeof mobility==='function'||finite(mobility)&&mobility>=0&&mobility<=1)||
    emit!=null&&typeof emit!=='function')throw TypeError('Invalid water interaction adapter')
  const actors=new Map(),seen=new Set(),recent=Array(128),q={},col={},sampled={},foot={}
  let cursor=0,total=0,kicked=0,mass=0,last=-Infinity,sequence=0
  function impact({id,kind='splash',time,x,y,z,strength=1,silt=0,vx=0,vz=0,radius=.085,bodyId=null,inject=true,floor=y}){
    check((typeof id==='string'||Number.isSafeInteger(id))&&kinds.includes(kind)&&[time,x,y,z,strength,silt,vx,vz,radius,floor].every(finite)
      &&strength>=0&&strength<=4&&silt>=0&&silt<=1&&radius>0,'Invalid water impulse')
    if(seen.has(id)||strength===0)return false
    const event={id,kind,time,x,y,z,strength,silt,vx,vz,radius,bodyId,floor}
    if(inject)water.disturb(x,z,strength,time,event)
    seen.delete(recent[cursor]);seen.add(id);recent[cursor]=id;cursor=(cursor+1)%recent.length
    total++;mass+=silt*strength
    if(inject)kicked++
    if(inject&&kind!=='split')spray?.impact(x,y,z,time,Math.min(2,strength))
    listener?.hear(event)
    emit?.(event)
    return true
  }
  function release(id,t=last){
    const c=actors.get(id)
    if(!c)return false
    if(c.bound)water.contact(id,null,t)
    actors.delete(id)
    return true
  }
  function reset(){
    for(const id of actors.keys())release(id)
    seen.clear();recent.fill(undefined)
    cursor=total=kicked=mass=sequence=0;last=-Infinity
  }
  function track(id,pose,t){
    check((typeof id==='string'||Number.isSafeInteger(id))&&finite(t),'Invalid contact id or time')
    if(pose==null){release(id,t);return null}
    const {x,z,lowerY,radius=.087,height=2*radius,kind='step'}=pose
    check([x,z,lowerY,radius,height].every(finite)&&radius>=.005&&radius<=2&&height>0&&height<=3&&
      (kind==='step'||kind==='splash'),'Invalid contact footprint')
    if(t<last-1e-8)reset()
    last=t
    let a=actors.get(id)
    if(a?.t===t)return a.out
    if(!a){
      check(actors.size<32,'At most 32 tracked paths')
      a={t:-Infinity,depth:0,bound:false,last:-Infinity,out:{}}
      actors.set(id,a)
    }
    const dt=t-a.t
    const jump=!(dt>0&&dt<=.25)||Math.hypot(x-a.x,z-a.z)>.65
    const vx=pose.vx??(jump?0:(x-a.x)/dt),vz=pose.vz??(jump?0:(z-a.z)/dt),vy=pose.vy??(jump?0:(lowerY-a.y)/dt)
    check(finite(vx)&&finite(vz)&&finite(vy),'Invalid contact velocity')
    sampleColumn(water,x,z,lowerY,height,t,q,col,sampled,bed)
    const ground=sampled.ground
    const depth=sampled.span>.001?sampled.depth:0
    const rx=vx-sampled.vx,rz=vz-sampled.vz,ry=vy-sampled.vy
    const drag=Math.hypot(rx,rz)
    const contact=depth>0
    const relative=contact?Math.hypot(drag,ry):0
    const area=Math.PI*radius*radius
    const immersed=depth/height
    const before=a.depth
    const o=a.out
    o.depth=depth;o.volume=depth*area;o.immersion=immersed;o.speed=relative
    o.surface=sampled.surface;o.wet=contact;o.fx=o.fy=o.fz=0;o.event=null
    if(contact){
      const cross=radius*depth*2
      o.fx=-.5*1000*cross*drag*rx;o.fz=-.5*1000*cross*drag*rz
      o.fy=9810*o.volume-.5*1000*area*ry*Math.abs(ry)*ramp(0,.35,immersed)
    }
    // A solid lid still transmits buoyancy. It cannot emit surface
    // splashes or a free wake from an actor moving underneath it.
    const exposed=contact&&q.material!=='ice'
    if(displace&&water.contact){
      if(exposed){
        foot.x=x;foot.z=z;foot.radius=radius;foot.depth=depth
        water.contact(id,foot,t);a.bound=true
      }else if(a.bound){water.contact(id,null,t);a.bound=false}
    }
    const entry=contact&&before<=.0001
    const near=contact&&finite(ground)?1-ramp(.0,radius*.7,lowerY-ground):0
    const gap=lowerY-ground-radius*.17
    const strike=contact&&gap<=0&&a.gap>0
    // A held object in moving water displaces current but cannot produce
    // repeated step impacts. Entry and grounding share one contact id.
    if(!jump&&exposed&&(kind==='step'?strike:entry)&&relative>.06&&t-a.last>.16&&
       (vy<-.015||Math.hypot(vx,vz)>.065)){
      const down=Math.max(0,kind==='step'?-vy:-ry)
      const strength=clamp(Math.sqrt(area/.024)*(.17+.5*down+.24*drag)*ramp(0,.034,sampled.span),0,2.4)
      const movable=typeof mobility==='function'?mobility(x,z,sampled.bodyId):mobility??q.mobility??0
      check(finite(movable),'Invalid sediment mobility')
      const silt=clamp(movable)*(strike?1:near)*ramp(.04,.64,down+.46*drag)
      // Interpolate the bottom crossing, not the pose's display frame.
      const back=strike&&finite(a.gap)?dt*clamp(-gap/(a.gap-gap)):0
      const impactId=typeof id+'/'+id+'/'+(++sequence)
      if(impact({id:impactId,kind,x:x-back*vx,y:sampled.surface,z:z-back*vz,time:t-back,strength,silt,vx:rx,vz:rz,radius,
          bodyId:sampled.bodyId,floor:finite(ground)?ground:sampled.surface})){
        o.event=impactId;a.last=t
      }
    }
    a.gap=gap;a.depth=depth;a.x=x;a.y=lowerY;a.z=z;a.t=t
    return o
  }
  return {impact,track,release,reset,dispose:reset,
    get stats(){return {active:actors.size,events:total,impulses:kicked,sediment:mass}}}
}
