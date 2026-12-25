// Calving: a tower that was cut to pieces beforehand cracks, settles, breaks
// up and falls into the sea. The whole course of an event is worked out when
// it is added, so every later moment is a lookup and no step is ever missed.
import {BatchedMesh,BufferAttribute,BufferGeometry,Group,InstancedMesh,Matrix4,Mesh,Quaternion,Vector3} from 'three'
import {hash01} from '../offshore/random.js'
import {bounds,clip,createMesher,measure,support} from './convex.js'
import {faces,noise,ramp,shatter} from './front.js'
import {createPlume} from './plume.js'

const g=9.81,mix=(a,b,t)=>a+(b-a)*t
const X=new Vector3(1,0,0)

export function iceGeometry(g){
  const out=new BufferGeometry()
  out.setAttribute('position',new BufferAttribute(new Float32Array(g.position),3))
  out.setAttribute('normal',new BufferAttribute(new Float32Array(g.normal),3))
  out.setAttribute('ice',new BufferAttribute(new Float32Array(g.ice),4))
  out.setAttribute('color',new BufferAttribute(new Float32Array(g.color),3))
  out.setIndex(new BufferAttribute(new Uint32Array(g.index),1))
  out.computeBoundingSphere()
  return out
}

// Cells that are gone collapse to nothing in the index of their mesh.
export function hideCells(lod,cells,gone){
  let dirty=false
  for(const c of cells){
    const want=gone.has(c)
    if(want===lod.hidden.has(c))continue
    const [a,n]=lod.ranges.get(c),index=lod.geometry.index
    if(want){index.array.fill(0,a,a+n);lod.hidden.add(c)}
    else{index.array.set(lod.full.subarray(a,a+n),a);lod.hidden.delete(c)}
    dirty=true
  }
  if(dirty)lod.geometry.index.needsUpdate=true
}

export function createCalving({front,light,paint,material,sea,height,near=()=>1,step=[1.5,2.2,1.5]}){
  const {size,waterline,salt}=front,object=new Group(),events=[],plume=createPlume({capacity:5200})
  object.name='Calving';object.add(plume.mesh)
  const row=(r,c)=>front.cells.find(x=>x.row===r&&x.column===c)
  const crumbShape=createMesher((p,q)=>{q[0]=p[0];q[1]=p[1];q[2]=p[2]},(p,q,n)=>[.5,.35,0,.3,1,1,1])
  for(const s of shatter(front.cells[0].slabs[0],{seed:5,piece:1e9,limit:1}).slice(0,1)){
    const m=measure(s);let c=s.map(f=>({...f,pts:f.pts.map((v,i)=>v-[m.x,m.y,m.z][i%3])}))
    for(let k=0;k<7;k++){
      const n=[hash01(k,1)-.5,hash01(k,2)-.5,hash01(k,3)-.5],l=Math.hypot(...n),u=n.map(v=>v/l)
      c=clip(c,u,1,faces.fresh);c=clip(c,u.map(v=>-v),.6+.5*hash01(k,4),faces.fresh)
    }
    crumbShape.add(c,0)
  }
  const crumbGeometry=iceGeometry(crumbShape)

  // The front-most towers still standing at that time around one place.
  function pick(at,where,count){
    const taken=new Set(events.filter(e=>e.at<=at).flatMap(e=>e.cells)),list=[]
    const near=front.cells.filter(c=>c.row<2&&!taken.has(c)&&(c.row===0||[...taken].some(t=>t.row===0&&Math.abs(t.x-c.x)<25*size)))
      .sort((a,b)=>Math.abs(a.x-where)+a.row*14*size-Math.abs(b.x-where)-b.row*14*size)
    for(const c of near)if(list.length<count&&(!list.length||list.some(o=>Math.abs(o.x-c.x)<34*size)))list.push(c)
    return list
  }

  // The costly part, in small steps, so that a host never waits for it.
  function* plan(event,where,style){
    const {at,size:power,cells}=event,before=events.slice(0,events.indexOf(event))
    const id=Math.round(at*16)+Math.round(where)*31+salt,h=(k,q=0)=>hash01(id,k,q)
    const cx=cells.reduce((s,c)=>s+c.x,0)/cells.length,top=Math.max(...cells.map(c=>c.top)),tall=top-waterline
    // Small events take the upper part, large ones break near the sea bed.
    const base=power<.3?waterline+tall*(.62-.5*power):waterline-5*size
    const face=Math.max(...cells.flatMap(c=>c.slabs.map(s=>bounds(s)[5]))),edge=front.line(cx)
    const yaw=-Math.atan((front.line(cx+8*size)-front.line(cx-8*size))/(16*size))
    const group=new Group(),free=[],pieces=[],stubs=[],solids=[]
    group.name='Calved ice';group.visible=false
    for(const c of cells)for(const s of c.slabs){
      const rest=clip(s,[0,1,0],base,faces.fresh),off=clip(s,[0,-1,0],-base,faces.fresh)
      if(rest&&base>front.bottom+.5)stubs.push(rest)
      if(off)solids.push(off)
    }
    const volume=solids.reduce((v,s)=>v+measure(s).volume,0),goal=mix(26,58,power)
    const ready=solids.flatMap((s,i)=>shatter(s,{seed:id+i*7,piece:volume/goal,limit:Math.max(1,Math.ceil(1.6*goal*measure(s).volume/volume))}))
    const lean=style==='lean'?1:style==='drop'?.12:.15+.75*h(1)
    const slip=.62*(1-.45*lean),pivot=[cx,base,edge-5*size],axis=new Vector3(Math.cos(yaw),0,-Math.sin(yaw)).normalize()
    // Motion of the tower while it still holds together.
    const whole=(s,out)=>{
      const pre=ramp(-3.2,0,s),f=Math.max(0,s)
      out.a=.012*pre+Math.min(1.15,lean*.05*(Math.cosh(.92*f)-1)+.02*f*f)
      out.y=-.16*size*pre-.5*g*slip*f*f*ramp(0,.7,f+.25)
      out.z=.25*size*pre+(.5+1.2*(1-lean))*f*f*.5
      return out
    }
    const pose={},q0=new Quaternion(),p=new Vector3(),p1=new Vector3()
    const carried=(c,s,out)=>{
      whole(s,pose);q0.setFromAxisAngle(axis,pose.a)
      return out.set(c.x-pivot[0],c.y-pivot[1],c.z-pivot[2]).applyQuaternion(q0).add(p1.set(pivot[0]+Math.sin(yaw)*pose.z,pivot[1]+pose.y,pivot[2]+Math.cos(yaw)*pose.z))
    }
    const sources=[]
    for(const [i,s] of ready.entries()){
      yield
      const m=measure(s),r=Math.cbrt(m.volume*.24),j=k=>hash01(id,i,k),c=new Vector3(m.x,m.y,m.z)
      const mesher=createMesher(front.shape,paint)
      mesher.add(s,step.map(v=>v*size))
      const geometry=iceGeometry(mesher)
      const high=Math.max(0,(c.y-base)/(top-base))
      let release=.3+1.55*high**.8+.55*j(1)
      const sink=waterline-.25*r
      for(let t=0;t<release;t+=1/30)if(carried(c,t,p).y<sink){release=t;break}
      const from=carried(c,release,new Vector3()).clone(),v=carried(c,release+.02,new Vector3()).sub(carried(c,release-.02,p)).multiplyScalar(25)
      // Pieces push each other apart, most of all towards the open sea.
      const out=(1+4.5*j(2))*(.5+high)
      v.x+=(c.x-cx)/(9*size)*2.2+3*(j(3)-.5)+Math.sin(yaw)*out;v.z+=Math.cos(yaw)*out;v.y+=1.6*(j(4)-.5)
      const root=Math.sqrt(Math.max(0,v.y*v.y+2*g*(from.y-sink))),fall=Math.max(0,(v.y+root)/g)
      const entry=release+fall,hit=new Vector3(from.x+v.x*fall,sink,from.z+v.z*fall)
      const turn=new Vector3(j(5)-.5,j(6)-.5,j(7)-.5).normalize().lerp(axis,.6).normalize()
      const rate=(.25+1.5*j(8))*Math.min(1.6,3.2*size/r)
      const held=new Quaternion().setFromAxisAngle(axis,whole(release,{}).a)
      // At rest the flattest side points up and one ninth stands out.
      let flat=null,least=Infinity
      for(const f of s){const w=support(s,f.n)+support(s,f.n.map(k=>-k));if(w<least){least=w;flat=f.n}}
      const rest=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),6.283*j(9)).multiply(new Quaternion().setFromUnitVectors(new Vector3(...flat),new Vector3(0,1,0)))
      const mid=flat[0]*c.x+flat[1]*c.y+flat[2]*c.z
      let lo=-least,hi=least
      for(let k=0;k<18;k++){
        const y=(lo+hi)/2,under=clip(s,flat,mid+y)
        if(under&&measure(under).volume>.89*m.volume)hi=y;else lo=y
      }
      const speed=Math.hypot(v.x,v.z),reach=(6+26*j(10)**1.5+9*high)*size*(1.25-.5*Math.min(1,r/(5*size)))
      pieces.push({geometry,c,r,release,entry,from,v,hit,turn,rate,held,rest,float:-(lo+hi)/2,vy:v.y-g*fall,
        x:hit.x+(speed>.1?v.x/speed:0)*reach+(j(11)-.5)*22*size,z:Math.max(hit.z,edge)+reach,phase:6.283*j(12),volume:m.volume,least})
      sources.push({t:at+entry,x:hit.x,z:hit.z,m:Math.sqrt(m.volume)*Math.min(26,Math.abs(v.y-g*fall)),r})
    }
    // One batch for all of them. The vertex capacity forces 32-bit indices:
    // three.js misplaces the parts of a 16-bit batch on WebGPU.
    yield
    const batch=new BatchedMesh(pieces.length,Math.max(65536,pieces.reduce((n,a)=>n+a.geometry.attributes.position.count,0)),pieces.reduce((n,a)=>n+a.geometry.index.count,0),material)
    batch.name='Calved pieces';batch.receiveShadow=true;batch.frustumCulled=batch.perObjectFrustumCulled=batch.sortObjects=false
    for(const a of pieces){a.id=batch.addInstance(batch.addGeometry(a.geometry));a.geometry.dispose();delete a.geometry}
    group.add(batch)
    // Let the floating pieces find room. A few passes are plenty.
    for(let k=0;k<60;k++)for(let i=0;i<pieces.length;i++){
      const a=pieces[i]
      for(let j=i+1;j<pieces.length;j++){
        const b=pieces[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)+1e-4,need=1.05*(a.r+b.r)-d
        if(need<=0)continue
        const u=need/d*.5,wa=b.volume/(a.volume+b.volume)
        a.x-=dx*u*2*wa;a.z-=dz*u*2*wa;b.x+=dx*u*2*(1-wa);b.z+=dz*u*2*(1-wa)
      }
      a.z=Math.max(a.z,front.line(a.x)+a.r*1.2+2*size)
    }
    // The wound: the stumps and the towers behind show deep, wet, new ice.
    const scar=createMesher(front.shape,paint),ranges=new Map(),raw=f=>({...f,kind:faces.fresh})
    const behind=new Set(cells.flatMap(c=>front.cells.filter(b=>!cells.includes(b)&&!before.some(e=>e.cells.includes(b))&&
      b.row<=c.row+1&&Math.abs(b.x-c.x)<30*size&&Math.abs(b.z-c.z)<27*size)))
    const lost=[...cells,...before.flatMap(e=>e.cells)]
    for(const b of behind){
      yield
      const start=scar.index.length
      // Only what faced the lost ice turns blue.
      for(const s of b.slabs)scar.add(s.map(f=>{
        if(f.kind===faces.top||f.hidden)return f
        let x=0,y=0,z=0,n=f.pts.length/3
        for(let i=0;i<f.pts.length;i+=3){x+=f.pts[i]/n;y+=f.pts[i+1]/n;z+=f.pts[i+2]/n}
        const open=lost.some(c=>(c.x-x)*f.n[0]+(c.z-z)*f.n[2]>1.5*size&&Math.hypot(c.x-x,c.z-z)<26*size)
        return open&&y>base-12*size?raw(f):f
      }),b.row<2?step.map(v=>v*size):[3*size,4*size,3*size])
      ranges.set(b,[start,scar.index.length-start])
    }
    for(const s of stubs)scar.add(s.map(f=>f.n[1]>.9?raw(f):f),step.map(v=>v*size))
    const scarGeometry=iceGeometry(scar),wound=new Mesh(scarGeometry,material)
    wound.castShadow=wound.receiveShadow=true;wound.name='Fresh scar'
    group.add(wound);free.push(scarGeometry)

    // Small blocks that run ahead of the break and rain along with it.
    const crumbs=[],amount=Math.round(mix(60,230,power))
    for(let i=0;i<amount;i++){
      const j=k=>hash01(id+9173,i,k),early=i<amount*.3
      const x=cx+(j(1)-.5)*(cells.length*22)*size,y=mix(base+.1*tall,top,j(2)**.7)
      const start=at+(early?-3+3.2*j(3):.1+2.4*j(3)),r=size*(.18+.75*j(4)**3)
      const z=front.line(x)+(1+2*j(5))*size,vz=(early?.6:2)+5*j(6)*(early?.3:1),vx=4*(j(7)-.5),vy=2*(j(8)-.3)
      const fall=(vy+Math.sqrt(vy*vy+2*g*(y-waterline)))/g
      const reach=size*(4+46*j(13)**1.3)
      crumbs.push({fx:x+vx*fall+(j(14)-.5)*reach*1.6,fz:Math.max(z+vz*fall,front.line(x)+3*size)+reach*.8,phase:6.283*j(15),start,end:start+fall,x,y,z,vx,vy,vz,r,ax:new Vector3(j(9)-.5,j(10)-.5,j(11)-.5).normalize(),w:2+6*j(12)})
    }
    const rain=new InstancedMesh(crumbGeometry,material,Math.max(1,amount))
    rain.frustumCulled=false;rain.renderOrder=1;rain.name='Ice crumbs';rain.receiveShadow=true
    group.add(rain)

    // Puffs. Dust from the cracks first, then the columns and the base surge.
    const puffs=[],puff=o=>puffs.push({drag:.8,fall:3,size:2,grow:2,alpha:.5,turn:0,lit:.8,cell:0,floor:waterline-2,...o})
    const normal=[Math.sin(yaw),Math.cos(yaw)]
    for(let i=0,n=Math.round(mix(60,240,power));i<n;i++){
      const j=k=>hash01(id+51,i,k),s=-3+6.4*j(1),drop=Math.max(0,s),x=cx+(j(2)-.5)*cells.length*22*size,y=mix(base+.05*tall,top,j(3))-.5*g*slip*drop*drop
      if(y<waterline+size)continue
      puff({at:at+s,life:2.5+4*j(4),x,y,z:front.line(x)+size*(1+(s>0?5*j(5):0)),vx:3*(j(6)-.5),vy:-1-3*j(7),vz:(s<0?.8:3.5)*j(8)+.4,drag:.55,fall:s<0?2.2:1.5,
        size:size*(s<0?.9+1.5*j(9):1.4+2.2*j(9)),grow:1.6+1.6*j(10),alpha:(s<0?.15:.09)*(.4+.6*j(11)),turn:6.283*j(12),lit:.3+.5*j(13),cell:Math.floor(4*j(14))})
    }
    sources.sort((a,b)=>b.m-a.m)
    const total=sources.reduce((s,a)=>s+a.m,0),budget=mix(340,2100,power)
    const strength=mix(.62,1.12,power),wide=Math.max(12*size,cells.length*14*size)
    // Light comes over one shoulder: that side of the cloud glows, the other
    // one and the inside stay blue.
    const side=(x,z,k)=>Math.max(.04,Math.min(1,.40+.42*((x-cx)/wide*-.85+(z-edge)/wide*.35)+.5*(k-.5)))
    for(const [i,a] of sources.entries()){
      const j=(k,q)=>hash01(id+i*977+3,k,q),big=Math.min(1,a.r/(3.2*size)),n=budget*a.m/total
      // Dense water: jets of drops on their own way through the air. Each is
      // a thin bright streak along its speed, so ice shows between them.
      const jets=Math.max(1,Math.round(n/9))
      for(let f=0;f<jets;f++){
        const angle=6.283*j(f,1),cos=Math.cos(angle),sin=Math.sin(angle),up=(10+20*j(f,2)**1.7)*strength*(.6+.55*big),o=3+13*j(f,3)
        const rim=a.r*(.8+.5*j(f,4)),x=a.x+cos*rim,z=a.z+sin*rim,at0=a.t+.35*j(f,5),shine=j(f,6)
        for(let k=0;k<11;k++){
          const u=1-.62*(k/10)**.9,w=q=>hash01(id+i*977+f*31,k,40+q)
          puff({at:at0+.04*w(1),life:(2.2+1.1*u)*(.8+.4*w(2)),x:x+(w(3)-.5)*.8*size,y:waterline,z:z+(w(4)-.5)*.8*size,vx:cos*o*u+.6*(w(5)-.5),vy:up*u,vz:sin*o*u+1.5*u+.6*(w(6)-.5),
            drag:.12,fall:g,size:size*(.42+.62*(k/10))*(.7+.6*w(7))*(.7+.5*big),grow:.5+.5*(1-u),alpha:.8-.42*u*u,turn:6.283*w(8),cell:Math.floor(4*w(9)),
            lit:.55+.5*side(x,z,.5*shine+.5*w(10)),long:1.5+2.1*u,floor:waterline-1,late:.62})
        }
      }
      // A low skirt of white water where the block went in. It stays below
      // the blocks' shoulders.
      for(let k=0;k<n*.34;k++){
        const w=q=>j(k,20+q),angle=6.283*w(1),cos=Math.cos(angle),sin=Math.sin(angle),o=(6+11*w(6))*strength
        puff({at:a.t+.1+.5*w(8),life:1.8+1.8*w(9),x:a.x+cos*a.r,y:waterline+size*.3,z:a.z+sin*a.r,vx:cos*o,vy:1+9*w(7)**1.5,vz:Math.abs(sin)*o*.9+2,drag:.7,fall:7,
          size:size*(.7+1.3*w(10)),grow:1.1+w(11),alpha:.26+.24*w(12),turn:6.283*w(3),cell:Math.floor(4*w(4)),lit:side(a.x+cos*8,a.z+sin*8,w(5))})
      }
    }
    // Thin mist comes later and slower: torn strings of faint puffs that
    // hang low, sink and drift apart.
    const when=sources.reduce((s,a)=>s+a.t*a.m,0)/total,veils=Math.round(mix(6,20,power))
    for(let f=0;f<veils;f++){
      const j=q=>hash01(id+7717,f,q),x=cx+(j(1)-.5)*wide*2.4,z=edge+size*(2+26*j(2)),y=waterline+size*(1+15*strength*j(3)**1.8)
      const way=-.5+2.3*j(4),speed=1+4.5*j(5)**1.5,ax=Math.cos(6.283*j(6)),ay=.6*(j(7)-.4),run=size*(7+16*j(8)),n=Math.round(9+9*j(9)),at0=when+1.4+3*j(10)
      for(let k=0;k<n;k++){
        const w=q=>hash01(id+7717+f*57,k,q),u=k/(n-1)-.5,thin=1-2.2*Math.abs(u)**1.5
        puff({at:at0+.8*w(1),life:(4+6*j(11))*(.6+.5*w(2)),x:x+ax*u*run+size*2*(w(3)-.5),y:Math.max(waterline+size,y+ay*u*run+size*3*(noise(f*7.1,k*.45,.5)-.5)),z:z+size*3*(w(4)-.5),
          vx:Math.sin(way)*speed+1.4+3*u*ax+(w(5)-.5),vy:.8*j(12)-.3,vz:Math.cos(way)*speed+(w(6)-.5),drag:.28,fall:.2+.4*j(13),size:size*(1+2*w(7)),grow:1.4+1.6*w(8),
          alpha:.17*Math.max(.12,thin)*(.35+.65*w(9)),turn:6.283*w(10),cell:Math.floor(4*w(11)),lit:side(x,z,w(12)),floor:waterline})
      }
    }
    plume.puffs.push(...puffs)
    const mass=sources.slice(0,Math.ceil(sources.length*.6)),weight=mass.reduce((s,a)=>s+a.m,0)
    const impact={t:mass.reduce((s,a)=>s+a.t*a.m,0)/weight,x:mass.reduce((s,a)=>s+a.x*a.m,0)/weight,z:mass.reduce((s,a)=>s+a.z*a.m,0)/weight}
    const undo=sea?.burst?.({x:impact.x,z:impact.z+5*size,at:impact.t-.45,height:size*mix(.8,3.9,power),length:size*mix(22,52,power),speed:Math.sqrt(g*size*mix(22,52,power)/6.283)*1.05,
      foam:size*mix(22,72,power)})
    object.add(group)
    Object.assign(event,{style:lean>.6?'lean':'drop',impact,behind:[...behind],wound:{geometry:scarGeometry,ranges,full:scarGeometry.index.array.slice(),hidden:new Set()},group,batch,pieces,crumbs,rain,puffs,free,undo,carried,whole,pivot,axis})
  }
  const finish=e=>{while(e.work)if(e.work.next().done)e.work=null}
  function add(at,{where=0,size:power=.6,style='auto'}={}){
    if(![at,where,power].every(Number.isFinite)||power<=0||power>1||Math.abs(where)>front.width/2||!['auto','drop','lean'].includes(style))
      throw RangeError('Invalid calving event')
    // An event only knows what is already lost when it is planned.
    if(events.length&&at<events.at(-1).at)throw RangeError('Add calving events in order of time')
    const cells=pick(at,where,power>.75?2:1)
    if(!cells.length)throw RangeError('Nothing is left to calve there')
    const e={at,where:cells.reduce((s,c)=>s+c.x,0)/cells.length,size:power,style,cells}
    e.work=plan(e,where,style);events.push(e)
    return {at,where:e.where,size:power}
  }

  const m=new Matrix4(),back=new Matrix4(),q=new Quaternion(),r=new Quaternion(),v=new Vector3(),one=new Vector3(1,1,1),scale=new Vector3()
  function place(e,a,s,t){
    if(s<a.release){e.carried(a.c,s,v);e.whole(s,e.pose??={});q.setFromAxisAngle(e.axis,e.pose.a)}
    else{
      const f=Math.min(s,a.entry)-a.release
      v.set(a.from.x+a.v.x*f,a.from.y+a.v.y*f-.5*g*f*f,a.from.z+a.v.z*f)
      const u=s-a.entry
      let angle=a.rate*f
      if(u>0){
        // In the water: a deep dive, two or three swings, then quiet riding.
        const w=Math.sqrt(g/Math.max(2.4*size,a.least*1.3)),d=.34,drift=1-Math.exp(-u/6.5)
        angle+=a.rate/.5*(1-Math.exp(-.5*u))
        v.x=mix(a.hit.x,a.x,drift);v.z=mix(a.hit.z,a.z,drift)
        const level=mix(waterline,height(v.x,v.z,t),ramp(0,2.5,u)),y0=a.hit.y-waterline-a.float,vy=.55*a.vy
        v.y=level+a.float+Math.exp(-d*u)*(y0*Math.cos(w*u)+(vy+d*y0)/w*Math.sin(w*u))+.05*Math.sin(.7*t+a.phase)*ramp(6,14,u)
      }
      q.setFromAxisAngle(a.turn,angle).multiply(a.held)
      if(u>0){
        q.slerp(a.rest,1-Math.exp(-((u/4.6)**2)))
        q.premultiply(r.setFromAxisAngle(X,.3*Math.exp(-u/9)*Math.sin(.9*u+a.phase)*ramp(0,3,u)+.018*Math.sin(.6*t+a.phase)*ramp(5,12,u)))
      }
    }
    // Geometry stays in the coordinates of the wall, so its pattern stays too.
    e.batch.setMatrixAt(a.id,m.compose(v,q,one).multiply(back.makeTranslation(-a.c.x,-a.c.y,-a.c.z)))
  }
  const covered=new Map()
  // While rings cross the bay everything that floats has to follow them.
  const rough=t=>events.some(e=>e.impact&&t>e.impact.t-1&&t<e.impact.t+48)
  function update(t,{camera,gone,sun,shade}={}){
    for(const e of events){
      const s=t-e.at,on=s>=-3.2
      if(on)finish(e)
      else if(e.work&&s>-14)for(let k=0;k<3&&e.work;k++)if(e.work.next().done)e.work=null
      if(!e.group)continue
      e.group.visible=on
      if(!on)continue
      for(const c of e.cells)gone.set(c,e)
      for(const c of e.behind)gone.set(c,e)
      // Once afloat a piece gives up its small shadow, so the map can rest.
      for(const a of e.pieces)place(e,a,s,t)
      e.batch.castShadow=s<13
      e.rain.castShadow=false
      // Landed debris out of reach of any wave sleeps: its place is final.
      const asleep=s>40&&!rough(t)&&near(e.impact.x,e.impact.z+30*size)===0&&e.crumbs.every(c=>!near(c.fx,c.fz))
      if(asleep&&e.asleep)continue
      e.asleep=asleep
      let n=0
      for(const c of e.crumbs){
        if(t<c.start)continue
        const f=t-c.start
        if(t>c.end){
          // What has rained down stays on the water as fresh brash.
          const u=asleep?1e3:t-c.end,w=near(c.fx,c.fz)+(1-near(c.fx,c.fz))*Math.exp(-u/9),d=1-Math.exp(-u/5),x=mix(c.x+c.vx*(c.end-c.start),c.fx,d),z=mix(c.z+c.vz*(c.end-c.start),c.fz,d)
          q.setFromAxisAngle(c.ax,c.w*(c.end-c.start)+c.w*.8*(1-Math.exp(-1.2*u))+.15*w*Math.sin(1.4*t+c.phase))
          e.rain.setMatrixAt(n++,m.compose(v.set(x,height(x,z,t)-c.r*.45-1.6*c.r*Math.exp(-u)*Math.cos(2.2*u),z),q,scale.setScalar(c.r)))
          continue
        }
        q.setFromAxisAngle(c.ax,c.w*f)
        e.rain.setMatrixAt(n++,m.compose(v.set(c.x+c.vx*f,c.y+c.vy*f-.5*g*f*f,c.z+c.vz*f),q,scale.setScalar(c.r)))
      }
      e.rain.count=n;e.rain.visible=n>0
      if(n)e.rain.instanceMatrix.needsUpdate=true
    }
    // A later event takes or redraws what an earlier one had laid bare.
    for(const e of events)if(e.group?.visible){
      covered.clear()
      for(const o of events.slice(events.indexOf(e)+1))if(o.group?.visible)for(const c of e.behind)if(o.cells.includes(c)||o.behind.includes(c))covered.set(c,o)
      hideCells(e.wound,e.behind,covered)
    }
    if(camera)plume.update(t,camera,{sun,shade})
  }
  // Shadows need a new map while something falls, and once when it is over.
  function stamp(t){
    let key=0
    for(const [i,e] of events.entries()){const s=t-e.at;if(s>=-3.2)key+=(s<13?1+s:1e4)*(i+1)}
    return key
  }
  // Crumbs are under a pixel in a half-size mirror.
  function simple(on){for(const e of events)if(e.rain)e.rain.visible=!on&&e.rain.count>0}
  return {object,add,update,stamp,rough,simple,events,plume,
    dispose(){for(const e of events){e.undo?.();for(const f of e.free??[])f.dispose();e.rain?.dispose();e.batch?.dispose()}crumbGeometry.dispose();plume.dispose();object.removeFromParent()}}
}
