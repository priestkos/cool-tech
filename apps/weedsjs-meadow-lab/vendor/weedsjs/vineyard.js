import * as T from 'three/webgpu'
import {
  attribute,vec2,vec3,float,mix,sin,cos,smoothstep,dot,normalize,abs,length,max,texture,
  positionGeometry,normalGeometry,transformNormalToView,positionViewDirection
} from 'three/tsl'
import {random,cellSeed,finite,positive,unit,fieldState,gustNode,centroid,pigment,maps,LeafMaterial} from './foliage.js'

export const vineyardProfile=Object.freeze({
  height:1.75,rowSpacing:2.25,lyreRowSpacing:3.2,spacing:1.1,cordon:.70,post:1.66,
  span:3.3,maturity:.88,wireGap:.26,lyreAngle:18,
  doubleArch:Object.freeze({spacing:1.40,span:4.20,head:.54,upperWire:.92,
    postLength:2.50,buried:.70,reach:.60,clearance:.10,postClearance:.126})
})

const {cordon,post,wireGap,doubleArch:Y}=vineyardProfile
const run=.88,fork=.46,shoulder=.35,tilt=Math.tan(vineyardProfile.lyreAngle*Math.PI/180)
const fixingX=.081,seat=.013
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const tau=2*Math.PI
const headHeight=training=>training==='arch'?cordon:training==='y'?Y.head:fork

// A bay contains whole planting intervals. In a double arch each stock
// occupies the centre of its interval. The poles fall between stocks.
export function vineyardLayout(options={}){
  const {training='arch',density=1}=options
  if(!['arch','y','lyre'].includes(training))throw new RangeError('Unknown vineyard training')
  const profile=training==='y'?Y:vineyardProfile
  const row=training==='lyre'?vineyardProfile.lyreRowSpacing:vineyardProfile.rowSpacing
  const rowSpacing=positive(options.rowSpacing??row,'rowSpacing')
  const nominal=positive(options.spacing??profile.spacing,'spacing')/positive(density,'density')
  // Leave room for the old head, even when using a very dense custom pitch.
  const spacing=training==='y'?Math.max(.80,nominal):nominal
  const target=Math.round(profile.span/spacing)
  const vinesPerBay=Math.max(1,training==='y'?Math.min(target,Math.floor(4.5/spacing)):target)
  const postHeight=training==='y'?Y.postLength-Y.buried:post
  return {training,rowSpacing,spacing,vinesPerBay,span:spacing*vinesPerBay,
    headHeight:headHeight(training),postHeight}
}
const {clamp,lerp}=T.MathUtils

// A small mipmapped relief map in blade coordinates. The five main ribs
// fan out from the petiole. Lateral veins branch towards the serrations.
function vineTexture(){
  const n=256, pixels=new Uint8Array(n*n), rng=random(155)
  function rib(x,y,dx,dy,width,depth){
    const steps=Math.ceil(n*Math.hypot(dx,dy))
    for(let i=0;i<=steps;i++){
      const t=i/steps,u=(.5+(x+t*dx)*.72)*n,v=(.19+(y+t*dy)*.79)*n
      const w=width*(1-.65*t)
      for(let a=Math.floor(u-2);a<=u+2;a++)for(let b=Math.floor(v-2);b<=v+2;b++){
        if(a<0||b<0||a>=n||b>=n)continue
        const k=b*n+a,d=Math.hypot(u-a,v-b)
        pixels[k]=Math.max(pixels[k],Math.min(255,235*(w+.55-d)))
      }
    }
    if(!depth)return
    for(let i=0;i<8;i++){
      const t=.18+.089*i,a=(i%2?1:-1)*(.48+rng()*.42)
      const s=(1-t)*(.53+.12*rng())
      rib(x+t*dx,y+t*dy,s*(dx*Math.cos(a)-dy*Math.sin(a)),s*(dy*Math.cos(a)+dx*Math.sin(a)),width*.48,depth-1)
    }
  }
  rib(0,0,0,1,1.65,2)
  for(const side of [-1,1]){
    rib(0,0,side*.54,.62,1.28,2)
    rib(0,0,side*.51,.02,1.1,1)
  }
  const texels=new Uint8Array(n*n*4)
  const knots=Float32Array.from({length:64*64},()=>rng()-.5)
  function bark(x,y){
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
    const a=64*(j&63),b=64*((j+1)&63),l=i&63,r=(i+1)&63
    return lerp(lerp(knots[a+l],knots[a+r],u),lerp(knots[b+l],knots[b+r],u),v)
  }
  // Tileable pigment variation and fibrous bark share the same texture.
  for(let i=0;i<n*n;i++){
    const u=tau*(i%n)/n,v=tau*Math.floor(i/n)/n
    const warp=1.3*Math.sin(v+4*u)+.42*Math.cos(v*3+13*u)
    const cloud=Math.sin(6*u+warp)*Math.sin(7*v-2*u)
    const thread=Math.sin(u*19+warp*2)+.55*Math.cos(u*47-warp)
    const grain=rng()-.5
    texels[4*i]=pixels[i]
    texels[4*i+1]=128+54*cloud+75*grain+23*Math.sin(u*27+v*16+warp)
    texels[4*i+2]=128+51*thread+22*grain+27*Math.sin(5*u-warp)
    // Broken runs of raised bark. Keep the two shoulders of each fissure
    // asymmetric and break up the fibres where old bark has peeled away.
    const x=(i%n)*.25,y=Math.floor(i/n)*.25
    const fleck=bark(x+warp,y),grainX=x+warp*1.14+.24*Math.cos(21*v+u*5)+.46*fleck
    const fibre=bark(grainX,y+2.7*warp)
    const phase=u*14+warp*2.05+1.4*Math.cos(7*v+u*5)+fleck*1.48
    const split=Math.abs(Math.sin(.5*phase))
    const strip=Math.sin(phase*3+fibre*2.5)
    const edge=44*Math.max(0,1-7*Math.abs(split-.316))-87*Math.max(0,1-4.1*split)
    texels[4*i+3]=clamp(128+edge+27*strip+37*grain+37*fleck+118*fibre+24*thread,0,255)
  }
  const map=new T.DataTexture(texels,n,n,T.RGBAFormat)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

// Build a small number of indexed templates. pivot is the spur on the
// permanent cordon, hinge is the node on this year's growing shoot.
function template(){
  const data=[],indices=[]
  function vertex(p,n,{pivot=p,hinge=p,kind=0,birth=0,tone=.5},u=0,v=0,light=1){
    const i=data.length/18
    data.push(p.x,p.y,p.z,n.x,n.y,n.z,pivot.x,pivot.y,pivot.z,kind,
      hinge.x,hinge.y,hinge.z,birth,u,v,tone,light)
    return i
  }
  function tube(path,radii,sides,part){
    const t=V(),x=V(1,0,0),z=V(),n=V(),p=V()
    let along=0
    const stub=part.kind===9
    for(let i=0;i<path.length;i++){
      const at=path[i]
      t.subVectors(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]).normalize()
      x.addScaledVector(t,-x.dot(t))
      if(x.lengthSq()<.001)x.set(0,1,0).addScaledVector(t,-t.y)
      x.normalize()
      z.crossVectors(t,x)
      if(i)along+=at.distanceTo(path[i-1])
      for(let j=0;j<=sides;j++){
        const a=tau*j/sides
        n.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(z,Math.sin(a))
        const rough=stub&&i<path.length-1?.115*Math.sin(3*a+17*along)+.064*Math.cos(5*a+path[0].y*42):0
        const end=stub&&i===path.length-1
        const color=stub?(end?.52:i===0?.39:i===1?.71:1.04)+rough*1.43:1
        const uv=stub?along*3.24:along
        const b=vertex(p.copy(at).addScaledVector(n,radii[i]*(1+rough)),n,part,j/sides,uv,color)
        if(!i||!j)continue
        const a0=b-2-sides
        indices.push(a0,a0+1,b-1,b-1,a0+1,b)
      }
    }
    if(part.kind===6||part.kind===9){
      const cap=part.kind===9?{kind:10}:part
      // Slightly recessed heartwood surrounded by a dark callus. The
      // rings only exist in the close model and cost no texture lookups.
      const rings=stub&&sides>6?[.25,.39,.61,.74,.85,1]:[1]
      const shade=[.67,.43,.83,.57,.79,.22]
      const center=vertex(p.copy(path.at(-1)).addScaledVector(t,stub?-.09*radii.at(-1):0),t,cap,.5,.5,stub?.36:.74)
      for(const [k,r] of rings.entries())for(let j=0;j<sides;j++){
        const a=tau*j/sides
        const f=r===1?1:r*(1+.07*Math.sin(a*3+path.at(-1).y*8))
        const u=f*Math.cos(a),v=f*Math.sin(a)
        p.copy(path.at(-1)).addScaledVector(x,u*radii.at(-1)).addScaledVector(z,v*radii.at(-1))
        if(stub)p.addScaledVector(t,(r-1)*.09*radii.at(-1))
        const gray=rings.length===1?.88:shade[k]*(j===1?.63:1)
        const b=vertex(p,t,cap,.5+.18*u,.5+.18*v,gray)
        const next=j===sides-1?b-sides+1:b+1
        if(k===0)indices.push(center,b,next)
        else indices.push(b-sides,b,next,next,next-sides,b-sides)
      }
    }
  }
  // At field distance subpixel stems become two-sided strips. Retain
  // every attachment node so stalks and blades meet the same shoot.
  function strip(path,radii,part){
    const t=V(),width=V(),normal=V(),p=V()
    const diagonal=V(.65,.48,.60)
    for(let i=0;i<path.length;i++){
      t.subVectors(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]).normalize()
      width.crossVectors(diagonal,t).normalize()
      normal.crossVectors(width,t)
      const b=vertex(p.copy(path[i]).addScaledVector(width,radii[i]),normal,part)
      vertex(p.copy(path[i]).addScaledVector(width,-radii[i]),normal,part)
      if(i)indices.push(b-2,b,b-1,b-1,b,b+1)
    }
  }
  function geometry(){
    const geo=new T.InstancedBufferGeometry()
    const source=new T.InterleavedBuffer(new Float32Array(data),18)
    for(const [name,size,offset] of [['position',3,0],['normal',3,3],['spur',4,6],['hinge',4,10],['organ',4,14]]){
      geo.setAttribute(name,new T.InterleavedBufferAttribute(source,size,offset))
    }
    geo.setIndex(indices)
    return geo
  }
  return {vertex,tube,strip,indices,geometry}
}

// A lobed, folded blade. The fan starts at the petiole sinus, leaving a
// genuine notch between the two rear lobes even when seen from below.
const outlines=[
  [[.23,-.17],[.53,.015],[.57,.54],[.23,.65],[0,1]],
  [[.16,-.16],[.49,-.04],[.58,.22],[.36,.25],[.60,.47],[.48,.65],[.24,.56],[.20,.78],[0,1]],
  [[.09,-.13],[.23,-.17],[.37,-.13],[.52,.015],[.56,.16],[.32,.145],[.55,.29],[.62,.45],
   [.54,.62],[.40,.63],[.21,.48],[.27,.72],[.15,.84],[0,1]]
]
function blade(g,level,part,base,yaw,tilt,roll,size){
  const front=V(Math.cos(yaw)*Math.cos(tilt),Math.sin(tilt),Math.sin(yaw)*Math.cos(tilt))
  const across=V(-Math.sin(yaw),0,Math.cos(yaw)).applyAxisAngle(front,roll)
  const up=V().crossVectors(across,front)
  const center=g.vertex(base,up,part,.5,.19,.72)
  let last
  function point(u,v){
    const fold=.095*Math.sin(Math.PI*v)-.24*u*u-.086*v*v+.024*Math.sin(13*u+2*v)
    const p=base.clone().addScaledVector(across,u*size).addScaledVector(front,v*size).addScaledVector(up,fold*size)
    const n=up.clone().addScaledVector(across,.68*u-.16*Math.cos(13*u+2*v)).addScaledVector(front,.68*v-.25).normalize()
    const i=g.vertex(p,n,part,.5+u*.72,.19+v*.79,1+.065*Math.sin(u*19+v*5))
    if(last!==undefined)g.indices.push(center,last,i)
    last=i
  }
  const outline=outlines[level]
  for(const side of [1,-1]){
    for(let i=side===1?0:outline.length-2;i>=0&&i<outline.length;i+=side){
      const [x,y]=outline[i]
      if(level===2&&last!==undefined){
        const [px,py]=outline[i-side]
        point((x+px)*.463*side,(y+py)*.463)
      }
      point(x*side,y)
    }
  }
}

// The shoulder, waist, length, slant and number of berries come from a
// single cluster seed. All three detail levels follow the same rachis.
function cluster(g,level,part,top,seed){
  const rng=random(seed)
  const size=.79+.26*rng(),lean=(rng()-.5)*.089,drift=(rng()-.5)*.042
  const shoulder=6+Math.floor(4*rng()),rows=7+Math.floor(5*rng())
  const angle0=tau*rng()
  const path=[],radii=[],berries=[]
  for(let i=0;i<rows;i++){
    const f=i/(rows-1)
    const p=top.clone().add(V(drift*f+.008*Math.sin(f*5),-size*i*.0195,lean*f))
    const count=i===rows-1?1:i===0?4:i===1?shoulder-1:Math.round(lerp(shoulder,1,(i-2)/(rows-3)))
    const radius=size*(count===1?0:.00430*count)
    path.push(p)
    radii.push(radius+.013*size)
    if(!level)continue
    for(let j=0;j<count;j++){
      const a=angle0+i*2.39+tau*(j+(rng()-.5)*.33)/count
      const d=radius*(.90+.23*rng())
      const center=p.clone().add(V(d*Math.cos(a),.012*(rng()-.5),d*Math.sin(a)))
      const r=size*(.0132+.0044*rng())*(1-.07*f)
      const tone=.37*part.tone+.63*rng()
      berries.push({center,r,tone})
      // The tiny pedicels are almost entirely behind the berries.
      if(level===2&&count>1)g.strip([p,center],[.0017,.001],part)
    }
  }
  if(!level){
    const penultimate=rows-2
    g.tube([path[0].clone().add(V(0,.01)),path[2],path[penultimate],path.at(-1).clone().add(V(0,-.013))],
      [.016,radii[2],radii[penultimate],.004],5,{...part,kind:3})
    return
  }
  g.tube(path,radii.map(()=>.0023),3,part)
  const sphere=berrySphere(level)
  for(const {center,r,tone} of berries){
    const berry={...part,kind:3,tone}
    // Darken the grooves between neighbouring grapes. Evaluate this once
    // in the template, so the cost doesn't grow with the number of vines.
    const nearby=[]
    for(const other of berries){
      const offset=other.center.clone().sub(center),distance=offset.length()
      if(!distance||distance>r+other.r+.012)continue
      nearby.push(offset.multiplyScalar(Math.min(1,(r+other.r+.012-distance)*55)/distance))
    }
    let base
    const p=V()
    for(const n of sphere.normals){
      let cover=0
      for(const neighbor of nearby)cover+=Math.max(0,n.dot(neighbor)-.32)
      const ao=1/(1+cover*1.6)
      const i=g.vertex(p.copy(center).addScaledVector(n,r),n,berry,n.x*.43+tone,n.y*.43+tone,ao)
      base??=i
    }
    for(const index of sphere.indices)g.indices.push(base+index)
  }
}

// Index the sphere once so a close berry needs just 42 vertices.
const spheres=[]
function berrySphere(level){
  if(spheres[level])return spheres[level]
  const geo=new T.IcosahedronGeometry(1,level-1),positions=geo.attributes.position
  const normals=[],indices=[],unique=new Map()
  for(let i=0;i<positions.count;i++){
    const n=V().fromBufferAttribute(positions,i)
    const key=n.toArray().map(x=>Math.round(x*1e4)).join()
    if(!unique.has(key)){
      unique.set(key,normals.length)
      normals.push(n)
    }
    indices.push(unique.get(key))
  }
  geo.dispose()
  return spheres[level]={normals,indices}
}

// The root graft, narrow shank and pollarded head are one continuous
// surface. Irregular flutes follow the grain from foot to crown. The head
// flares preferentially along the row, where previous canes were pruned.
function stock(g,h,variant,level,rng){
  const turn=variant-1
  const scale=(h>.6?1:.86)*(.94+.11*rng())
  const cut=rng()-.5,lean=rng()-.5
  const stations=[
    // height, centre across the row, centre along the row, radius
    [-.061,0,0,.033],[.04,0,0,.033],[.105,.003,.009,.048],
    [.15,-.005,-.015,.042],[.23,-.014,-.033,.031],
    [.35,-.021,-.045,.027],[.48,-.018,-.042,.029],
    [.61,-.012,-.034,.032],[.73,-.005,-.023,.036],
    [.80,.003,-.012,.045],[.86,.006,-.007,.043],
    [.92,.004,.002,.058],[.98,0,.014,.069],[1.035,-.005,.014,.057],
    [1.067,-.010,-.014,.030]
  ]
  const sections=level===0?[0,2,4,7,9,12,14]:level===1?[0,1,2,4,6,8,10,12,13,14]:stations.keys()
  const rings=Array.from(sections,i=>{
    const [f,x,z,r]=stations[i],bow=Math.sin(Math.PI*clamp(f,0,1))
    return {center:V(x+turn*.026*bow,f*h,z+lean*.054*bow),r:r*scale,elongation:i>=11?1.19:1}
  })
  const sides=[5,7,19][level],part={kind:0}
  const p=V(),n=V()
  for(let i=0;i<rings.length;i++){
    const {center,r,elongation}=rings[i],below=rings[Math.max(0,i-1)],above=rings[Math.min(rings.length-1,i+1)]
    const delta=above.center.clone().sub(below.center)
    for(let j=0;j<=sides;j++){
      const a=tau*j/sides,dx=Math.cos(a),dz=-Math.sin(a),phase=a*3+center.y*9+variant*1.41
      const ridge=.124*Math.sin(phase)+.077*Math.cos(5*a+center.y*13)+.056*Math.cos(a*7-center.y*6)
      const twist=.36*Math.cos(phase)-.25*Math.sin(a*5+center.y*13)-.19*Math.sin(a*7-center.y*6)
      const radius=r*(1+ridge)
      p.set(radius*dx,0,radius*dz*elongation).add(center)
      const slope=(delta.x*dx+delta.z*dz+above.r-below.r)/delta.y
      n.set(dx-twist*dz,-slope,dz+twist*dx).normalize()
      const flake=.89+.11*Math.cos(a*4+center.y*21)
      const k=g.vertex(p,n,part,j/sides+.021*Math.sin(phase),center.y*2.28,flake*(.91+ridge*1.94))
      if(!i||!j)continue
      const b=k-sides-2
      g.indices.push(b,b+1,k-1,k-1,b+1,k)
    }
  }
  const cap=g.vertex(rings.at(-1).center,V(0,1),part,.5,h*2.7)
  for(let j=cap-sides-1;j<cap-1;j++)g.indices.push(cap,j,j+1)

  // Each sawn spur has a collar, a short straight stub and a chamfer.
  // The cut face owns its flat normal and lighter exposed end grain.
  function spur(from,to,r,tip){
    const base=V(...from).multiplyScalar(scale)
    const end=V(...to).multiplyScalar(scale)
    base.y+=h
    end.y+=h
    const mid=t=>base.clone().lerp(end,t)
    const path=level===2?[base,mid(.31),mid(.58),mid(.76),mid(.95),end]:
      level?[base,mid(.47),mid(.91),end]:[base,end]
    const radii=level===2?[r*1.14,r*1.055,r*.88,tip*1.14,tip*1.02,tip*.81]:
      level?[r,r*.90,tip,tip*.82]:[r,tip]
    g.tube(path,radii.map(v=>v*scale),[4,5,tip>.012?11:6][level],{kind:9})
  }
  const outward=.128+turn*.012
  spur([.003,-.013,.018],[.012*turn,.034+cut*.041,outward],.057,.029)
  spur([-.012,-.004,-.021],[-.033+lean*.04,.087+turn*.011,-.059],.042,.022)
  if(level){
    spur([.006,0,-.015],[.046+turn*.018,.060-cut*.022,-.037+turn*.023],.032,.020)
    if(variant!==2)spur([0,.017,.065],[-.015,.072+lean*.022,.089],.030,.015)
    if(variant!==1){
      const offset=-h*.852/scale
      spur([0,offset,0],[.049,offset+.081,.047],.022,.013)
    }
  }
  if(level===2){
    spur([-.011,-.069,-.003],[-.098+lean*.029,-.045,.021+cut*.06],.018,.009)
    spur([.003,-.05,-.015],[-.046,-.057,-.061+cut*.02],.023,.013)
    spur([-.007,-.031,.066],[-.031,-.018,.105],.025,.012)
    if(variant!==0)spur([.009,-.074,.003],[.053,-.064,.017],.012,.007)
    if(variant!==1)spur([.006,.017,.076],[-turn*.046,.046+turn*.012,outward-.032],.025,.014)
  }
}

// The training plan owns both wire heights and the permanent wood.
// The arch is a single cane per stem. Its apex crosses the bending wire
// and its free end returns to the bottom wire, all in the +Z direction.
// The in-row Y forks in the YZ plane under a single green wall. The
// transverse lyre forks in XY and carries a separate canopy on each side.
function vineTemplate(variant,level,training){
  const g=template(),rng=random(3041+341*variant)
  const jitter=amount=>amount*(2*rng()-1)
  const head=V(0,headHeight(training),0)
  stock(g,head.y,variant,level,rng)
  const shoots=[],fruiting=[],blades=[]
  function bud(pivot,side,wall,fruit){
    const length=(training==='y'?1.91:1.69)+jitter(.14)-pivot.y
    const drift=jitter(training==='y'?.068:.095)
    const joints=[pivot]
    for(let j=1;j<=9;j++){
      const f=j/9
      joints.push(V(
        pivot.x+wall*tilt*length*f+side*(.064*Math.sin(f*3.4)+.061*f)+jitter(.029),
        pivot.y+f*length,
        pivot.z+f*drift+.034*Math.sin(f*6+variant)+jitter(.014)
      ))
    }
    shoots.push({joints,fruit,side})
  }
  function bind(x,y,z,end=false){
    if(!level)return
    const loop=Array.from({length:11},(_,i)=>{
      const a=i*tau/10
      return V(x+(end?.011:.015)*Math.cos(a),y+(end?.009:.015)*Math.sin(a),z+(end?.010*Math.sin(a):0))
    })
    g.tube(loop,loop.map(()=>.0023),3,{kind:7})
  }
  if(training==='y'){
    for(const side of [-1,1]){
      // Two short, independently bowed fruiting canes. A continuous
      // tangent at the upper wire leads into the lower tie on each side.
      const crest=Y.reach*(.56+jitter(.056)),high=Y.upperWire+seat
      const lift=high-head.y,fall=high-cordon
      const shoulder=.137+jitter(.026),start=.055+jitter(.018)
      const shoulderY=.035+jitter(.016),bow=jitter(.026)
      const arm=[head],radii=[.027]
      for(let j=1;j<=16;j++){
        const rising=j<=8,t=rising?j/8:(j-8)/8,u=1-t
        const z=rising?3*u*u*t*start+3*u*t*t*(crest-shoulder)+t*t*t*crest:
          u*u*u*crest+3*u*u*t*(crest+shoulder)+3*u*t*t*(Y.reach-shoulderY)+t*t*t*Y.reach
        const y=rising?head.y+lift*(1-u*u*(1+.97*t)):high-fall*t*t*(1+.32*u)
        const x=bow*4*u*t*(rising?1:-.53)
        arm.push(V(x,y,side*z))
        radii.push(.007+.020*(1-j/16)**1.72)
      }
      // A short projecting tip beyond the lower wire, without a sharp elbow.
      arm.push(V(0,cordon-.022,side*(Y.reach+.004)))
      radii.push(.006)
      g.tube(arm,radii,level===2?7:4,{kind:6})
      bind(0,Y.upperWire+.006,side*crest)
      bind(0,cordon,side*Y.reach,true)
      for(const [j,k] of [4,7,10,14].entries())bud(arm[k],j%2?side:-side,0,j!==1||side===1)
    }
  }else if(training==='lyre'){
    for(const wall of [-1,1]){
      const x=wall*shoulder
      const path=[head,V(x*.28,fork+.093,.021),V(x*.72,cordon-.034,.036),
        V(x*.94,cordon+.005,.058),V(x,cordon+.019,.083)]
      const radii=[.029,.025,.022,.019,.018]
      for(let j=0;j<6;j++){
        const pivot=V(x+jitter(.006),cordon+.019-.00165*j+jitter(.002),.115+.149*j+jitter(.014))
        path.push(pivot)
        radii.push(.018-.002*j)
        bud(pivot,j===2?-wall:wall,wall,j!==4)
      }
      g.tube(path,radii,level===2?7:4,{kind:6})
      bind(x,cordon+.006,.72)
    }
  }else{
    const path=[],radii=[]
    for(let i=0;i<=16;i++){
      const a=i*Math.PI/16
      const x=.012*Math.sin(2*a)*(1-.18*variant)
      const curve=Math.sin(a),bias=(variant-1)*curve*curve
      const y=cordon+wireGap*curve+.024*bias*Math.sin(2*a)**2
      path.push(V(x,y,run*.5*(1-Math.cos(a))+.025*bias))
      radii.push(.018-.00062*i)
    }
    path.push(V(.003,cordon-.022,run-.004))
    radii.push(.007)
    g.tube(path,radii,level===2?7:4,{kind:6})
    bind(0,cordon+wireGap,path[8].z)
    bind(0,cordon,run,true)
    for(const [j,i] of [2,4,6,7,9,10,12,14].entries()){
      bud(path[i],j%2?1:-1,0,j!==3)
    }
  }
  const dormant=g.indices.length
  for(const {joints,fruit,side} of shoots){
    const pivot=joints[0]
    const shoot={pivot,kind:1,tone:rng()}
    const widths=[.008,.007,.0065,.005,.0046,.004,.0035,.003,.002,.001]
    if(level)g.tube(joints,widths,4,shoot)
    else g.strip(joints,widths,shoot)
    if(fruit){
      const node=rng()
      const hinge=joints[node<.42?1:node<.90?2:3]
      const fruitPart={pivot,hinge,kind:5,birth:.43+.15*rng(),tone:rng()}
      const elbow=hinge.clone().add(V(side*.062,.008,jitter(.036)))
      const top=elbow.clone().add(V(side*(.036+rng()*.052),-.055-.071*fruitPart.tone,jitter(.041)))
      const neck=elbow.clone().lerp(top,.64).add(V(side*.013,.019))
      fruiting.push({part:fruitPart,path:[hinge,elbow,neck,top],seed:Math.floor(rng()*0x1000000)})
    }
    const start=rng()
    for(let j=1;j<joints.length;j++){
      const hinge=joints[j],f=j/9
      const yaw=(j%2?Math.PI:0)+start*1.26-.63+jitter(.93)
      const base=hinge.clone().add(V(.078*Math.cos(yaw),.036+jitter(.041),.078*Math.sin(yaw)))
      const tilt=(.35*f-.73)+jitter(.63)
      const scale=(.200+jitter(.044))*(1-.23*f*f)
      const roll=jitter(.68)
      const part={pivot,hinge,kind:4,birth:.035+f*.714+jitter(.034),tone:rng()}
      blades.push({part,base,yaw,tilt,roll,scale})
      if(level===2&&(j===6||j===9)){
        const coil=[hinge],radii=[.0015]
        for(let i=0;i<15;i++){
          const a=i*.89+start,r=.012*Math.min(1,i*.43)*(1-i/20)
          const arm=.056+.018*(1-Math.exp(-i*.47))
          coil.push(hinge.clone().add(V(-arm*Math.cos(yaw)+r*Math.sin(a),.04+i*.0057,-arm*Math.sin(yaw)+r*Math.cos(a))))
          radii.push(.0011-i*.000047)
        }
        g.tube(coil,radii,3,part)
      }
    }
  }
  // Turn low blades away from the heavy fruiting zone before settling
  // their folds. This keeps berry shoulders clear under ordinary wind.
  for(const {part,base,yaw,tilt,roll,scale} of blades){
    const {hinge}=part
    let angle=tilt
    if(hinge.y<1.24&&tilt<0){
      const tip=base.clone().add(V(Math.cos(yaw)*Math.cos(tilt),Math.sin(tilt),Math.sin(yaw)*Math.cos(tilt)).multiplyScalar(scale))
      for(const {path} of fruiting){
        const top=path.at(-1)
        if(tip.y<top.y+.065&&Math.hypot(tip.x-top.x,tip.z-top.z)<.16){
          angle=Math.max(tilt,Math.asin(clamp((top.y+.09-base.y)/scale,-.64,.52)))
        }
      }
    }
    if(level)g.tube([hinge,base],[.0024,.0016],3,part)
    else g.strip([hinge,base],[.0024,.0016],part)
    blade(g,level,{...part,kind:2},base,yaw,angle,roll,scale)
  }
  const green=g.indices.length
  for(const {part,path,seed} of fruiting){
    const widths=[.0042,.0038,.0035,.0031]
    if(level)g.tube(path,widths,5,part)
    else g.strip(path,widths,part)
    cluster(g,level,part,path.at(-1),seed)
  }
  const geometry=g.geometry()
  geometry.userData.ranges=[dormant,green,geometry.index.count]
  return geometry
}

// Compile one support and its adjoining wire span. The two sloping arms
// overlap the central post at their foot. All wires end inside the timber.
const inset=.043
function supportTemplate(wire,training){
  const g=template()
  function beam(start,end,radius){
    const t=end.clone().sub(start).normalize()
    const right=V(t.y,-t.x,0)
    const corners=[V(-1,0,-1),V(1,0,-1),V(1,0,1),V(-1,0,1)].map(p=>
      V(0,0,p.z*radius).addScaledVector(right,p.x*radius))
    const part={kind:5}
    for(let i=0;i<4;i++){
      const left=corners[i],right=corners[(i+1)%4]
      const n=left.clone().add(right).normalize()
      const emit=(p,at,u)=>g.vertex(p.clone().add(at),n,part,u,at.y,.70+.30*clamp(at.y*2.7,0,1))
      const a=emit(left,start,i)
      emit(left,end,i)
      emit(right,start,i+1)
      emit(right,end,i+1)
      g.indices.push(a,a+1,a+2,a+2,a+1,a+3)
    }
    // The top cap owns its hard normal.
    let first
    for(const p of corners){
      const index=g.vertex(p.clone().add(end),t,part,p.x,p.z,1.20)
      first??=index
    }
    g.indices.push(first,first+2,first+1,first,first+3,first+2)
  }
  function line(x,y){
    g.tube([V(x,y),V(x,y,1)],[.003,.003],4,{kind:8})
  }
  if(training==='lyre'){
    if(!wire)beam(V(0,-.085),V(0,fork+.036),.052)
    for(const side of [-1,1]){
      const arm=y=>V(side*(shoulder+tilt*(y-cordon)),y)
      if(wire){
        for(const y of [cordon,1.12,1.57])line(arm(y).x,y)
      }else{
        beam(V(0,fork-.017),V(side*(shoulder+.022),cordon+.02),.032)
        beam(arm(cordon-.031),arm(post),.029)
      }
    }
  }else if(wire){
    line(fixingX,cordon)
    for(const y of training==='y'?[Y.upperWire,1.25,1.54,1.76]:[cordon+wireGap-seat,1.24,1.55])line(0,y)
  }else if(training==='y'){
    beam(V(0,-Y.buried),V(0,Y.postLength-Y.buried),.045)
  }else beam(V(0,-.085),V(0,post),.045)
  return g.geometry()
}

function trellisMaterial(u,map,lyre){
  const m=new LeafMaterial({side:T.DoubleSide})
  const root=attribute('root','vec4'),rail=attribute('rail','vec4'),organ=attribute('organ','vec4')
  const height=u.height.div(vineyardProfile.height)
  const p=positionGeometry,y=p.y.mul(height).add(p.z.mul(rail.x))
  const x=lyre?p.x.add(max(0,p.y.sub(cordon)).mul(height.sub(1)).mul(tilt).mul(p.x.sign())):p.x
  m.positionNode=root.xyz.add(vec3(x,y,p.z.mul(root.w)))
  m.normalNode=normalize(centroid(transformNormalToView(normalGeometry)))
  const wire=attribute('spur','vec4').w.equal(8)
  const grain=centroid(organ.xy.mul(vec2(.73,1.55)).add(rail.y))
  const fiber=texture(map,grain).b.sub(.5).mul(.63).add(1)
  const color=wire.select(pigment(0x606261),pigment(0x876b52).mul(organ.w).mul(rail.y))
  m.colorNode=centroid(color.mul(float(1).sub(u.wet.mul(.31)))).mul(fiber)
  m.surface(0,.84,.38,u.wet.mul(.38))
  m.fieldNode=maps(u,float(0),rail.y,float(0),u.wet,u.stress,u.ripe)
  return m
}

function vineMaterial(u,map,training){
  const root=attribute('root','vec4'),rail=attribute('rail','vec4'),site=attribute('site','vec4')
  const spur=attribute('spur','vec4'),hinge=attribute('hinge','vec4'),organ=attribute('organ','vec4')
  const kind=spur.w,wood=kind.equal(0).or(kind.greaterThan(5.5)),leaf=kind.equal(2),fruit=kind.equal(3)
  const vigor=site.y,phase=site.z,tone=organ.z
  const bundle=fruit.or(kind.equal(5))
  const habit=hinge.w.mul(117.53).add(phase.mul(13.71)).fract()
  const tint=hinge.w.mul(73.66).add(phase.mul(5.18)).fract()
  const age=u.ripe.add(vigor.sub(.5).mul(-.21)).add(tone.sub(.5).mul(.31))
    .add(bundle.select(tint.sub(.5).mul(.35),0)).saturate()
  const stress=u.stress.mul(float(1.16).sub(vigor.mul(.32))).saturate()
  const ripen=smoothstep(.43,.75,age)
  const height=u.height.div(vineyardProfile.height)
  const stage=smoothstep(0,.91,u.growth)
  const opening=smoothstep(hinge.w,hinge.w.add(.20),u.growth)
  // Growing the attachment along with the shoot keeps leaves and fruit
  // attached at every stage. Scale individual berries isotropically.
  const node=mix(spur.xyz,hinge.xyz,stage)
  const size=height.clamp(.43,1.13).mul(opening)
  const weight=habit.greaterThan(.105).select(habit.mul(.53).add(.68),0)
  const offset=positionGeometry.sub(hinge.xyz).mul(size).mul(bundle.select(weight,1))
  const mirror=training==='y'?vec2(rail.z,1):rail.zw
  const base=node.y.div(headHeight(training)).saturate()
  const crook=sin(base.mul(Math.PI)).mul(wood.select(phase.sub(.5),0))
  const lengthAbove=max(0,node.y.sub(spur.y))
  const rise=lengthAbove.mul(root.w)
  const open=training==='lyre'?rise.mul(height).sub(lengthAbove).mul(tilt).mul(spur.x.sign()):float(0)
  // The lower fixing wire passes behind the head. Bend only the free
  // end of the cane to meet it, independently of the mirrored habit.
  const tuck=training==='arch'?smoothstep(.72,run,node.z).mul(fixingX):
    training==='y'?smoothstep(.389,.586,abs(node.z)).mul(fixingX):float(0)
  // Reuse the spare component of the per-stock rail vector for the
  // negative arm. Preserve the girth of the old head under tight spacing.
  const width=training==='y'?kind.equal(0).or(kind.greaterThan(8)).select(1,
    node.z.lessThan(0).select(rail.w,site.w)):site.w
  const branch=vec2(node.x.add(open).mul(mirror.x).add(tuck),node.z.mul(width))
  const xz=branch.add(offset.xz.add(vec2(.043,.081).mul(crook)).mul(mirror))
  const grade=rail.x.add(branch.y.mul(rail.y))
  const y=node.y.sub(lengthAbove).add(rise).mul(height).add(grade.mul(base)).add(offset.y)
  const dr=branch.add(root.xz).sub(u.contact)
  const d=length(dr)
  const push=float(1).sub(smoothstep(.04,u.radius,d)).mul(u.press)
  const gust=gustNode(root,u,.14,.72)
  const wind=u.wind.mul(site.x).clamp(-2,2)
  const load=u.direction.mul(wind.mul(gust)).add(dr.div(max(.04,d)).mul(push.mul(1.43)))
  const tip=rise.mul(rise).mul(.098)
  const flutter=sin(u.time.mul(5.5).add(phase.mul(13)).add(hinge.w.mul(21)).add(tone.mul(5)))
    .mul(u.gusts).mul(wind).mul(.069)
  const reach=leaf.select(length(organ.xy.sub(vec2(.5,.19))).mul(size).mul(.26),0)
  const droop=reach.mul(stress.mul(.23).add(u.wet.mul(.036)).add(flutter))
  const swing=load.mul(tip.add(reach.mul(.18)))
  const b=xz.add(swing)
  const m=new LeafMaterial({side:T.DoubleSide})
  m.positionNode=root.xyz.add(vec3(b.x,y.sub(droop),b.y))
  const normal=normalGeometry
  const far=smoothstep(2.5,13,length(root.xz.sub(u.eye.xz)))
  const sides=normal.xz.mul(mirror).add(load.mul(normal.y).mul(rise).mul(.15))
  const up=normal.y.add(leaf.select(far.mul(.91).add(.19).sub(flutter),0))
  m.normalNode=normalize(centroid(transformNormalToView(vec3(sides.x,up,sides.y))))

  // A canopy's sheltered interior is cooler. Sunlit shoot tips and new
  // leaves are warmer. Drought bronzes the low leaves first.
  const light=organ.w
  const crown=smoothstep(.77,1.75,node.y)
  const edge=smoothstep(.065,.25,abs(xz.x))
  const sky=crown.mul(.57).add(edge.mul(.32)).add(.19).saturate()
  const leafAge=tone.mul(.38).add(crown.mul(.42)).add(vigor.mul(.34)).sub(.085).saturate()
  const green=mix(pigment(0x154628),pigment(0x8eae37),leafAge.mul(leafAge))
  const senescence=smoothstep(.79,1.22,age).mul(float(1).sub(crown.mul(.69))).add(stress.mul(.86))
  const leafColor=mix(green,pigment(0xd58c29),senescence.saturate())
    .mul(sky.mul(.77).add(.33)).mul(light)
  const bloom=mix(pigment(0x38142e),pigment(0x514585),tint.mul(.58).add(tone.mul(.45)))
  const grape=mix(mix(pigment(0x9db744),pigment(0xae4840),smoothstep(.41,.64,age)),bloom,ripen)
    .mul(light).mul(normal.y.mul(.46).add(.97))
  const cane=mix(pigment(0x79502c),pigment(0x9aab40),smoothstep(.75,1.60,node.y))
  const stockColor=mix(pigment(0x413c34),pigment(0x70685b),vigor).mul(light)
  const freshWood=kind.equal(6).select(training==='y'?
    smoothstep(.015,.178,abs(node.z)):smoothstep(fork,.84,node.y),0)
  const bark=mix(stockColor,pigment(0x805133),freshWood)
  const cut=kind.equal(10).select(pigment(0xb49875).mul(light),bark)
  const color=wood.select(kind.equal(7).select(pigment(0x5d5444),cut),leaf.select(leafColor,fruit.select(grape,cane)))
  const detail=texture(map,centroid(organ.xy))
  const grain=kind.equal(10).select(.36,kind.equal(6).select(.54,wood.select(1,0)))
  const marks=centroid(vec3(leaf.select(1,0),grain,fruit.select(light,0)))
  const pattern=detail.r.mul(marks.x).mul(.65).add(detail.a.sub(.5).mul(marks.y).mul(1.57))
    .add(detail.g.sub(.5).mul(.31)).add(1)
  const rim=float(1).sub(abs(dot(m.normalNode,positionViewDirection)).saturate())
  const wax=rim.mul(rim).mul(marks.z).mul(centroid(ripen)).mul(vec3(.029,.034,.060))
  m.colorNode=centroid(color.mul(float(1).sub(u.wet.mul(.22)))).mul(pattern).add(wax)
  const wet=fruit.select(u.wet.mul(.28).add(.64),u.wet)
  m.surface(leaf.select(.72,fruit.select(.055,0)),leaf.select(sky.mul(.82).add(.27),.86),
    leaf.select(far.mul(.30),fruit.select(.03,.25)),wet)
  m.fieldNode=maps(u,gust.mul(wind),vigor,push,u.wet,stress,age)
  return m
}

export function createVineyard(options={}){
  const {
    seed=713,extent=18,distance=22,quality=1,
    heightAt,densityAt,heightScaleAt,windExposureAt,windDirection=[.93,.36],
    variation=1,heightVariation=.16*variation,jitter=.6,receiveShadow=true,castShadow=false,growth=1
  }=options
  const layout=vineyardLayout(options)
  const {training,rowSpacing:row,spacing:pitch,vinesPerBay:span,span:bay,postHeight}=layout
  const lyre=training==='lyre',double=training==='y'
  const height=positive(options.height??vineyardProfile.height,'height')
  finite(seed,'seed')
  positive(extent,'extent')
  positive(distance,'distance')
  unit(jitter,'jitter')
  unit(heightVariation,'heightVariation')
  unit(growth,'growth')
  for(const [key,fn] of Object.entries({heightAt,densityAt,heightScaleAt,windExposureAt})){
    if(fn!=null&&typeof fn!=='function')throw new TypeError(key+' must be a function')
  }
  const group=new T.Group()
  group.name='Vineyard'
  const state=fieldState(group,windDirection,height,{...options,maturity:options.maturity??vineyardProfile.maturity})
  const {u,setConditions}=state
  u.growth.value=growth
  const map=vineTexture(),material=vineMaterial(u,map,training),wood=trellisMaterial(u,map,lyre)
  const half=Math.floor(extent/pitch+(double?1e-8:.27)),nRows=Math.floor(extent/row+.5)
  const nBays=Math.ceil(half/span),reach=Math.ceil(distance/bay)+1
  const across=Math.ceil(distance/row)+1
  const near=quality?1.52:1.10,mid=quality?5.08:3.85
  const batches=[]
  const frustum=new T.Frustum(),clip=new T.Matrix4(),previous=new T.Matrix4(),box=new T.Box3()
  const active=new Map(),placed=new Set()
  let ax,az,disposed=false,valid=false

  // One interleaved instance stream per silhouette and detail level.
  // The maximum comes from the streaming window, independent of plot size.
  const windowSize=Math.min(2*nRows,across*2+1)*Math.min(2*nBays,reach*2+1)
  function batch(name,geometry,mat,capacity){
    const data=new T.InstancedInterleavedBuffer(new Float32Array(12*capacity),12)
    data.setUsage(T.DynamicDrawUsage)
    for(const [i,key] of ['root','rail','site'].entries()){
      geometry.setAttribute(key,new T.InterleavedBufferAttribute(data,4,i*4))
    }
    geometry.boundingBox=new T.Box3()
    geometry.boundingSphere=new T.Sphere()
    geometry.setDrawRange(0,geometry.index.count)
    const mesh=new T.Mesh(geometry,mat)
    mesh.name=name
    mesh.raycast=()=>{}
    mesh.receiveShadow=receiveShadow
    mesh.castShadow=castShadow
    mesh.visible=false
    group.add(mesh)
    const b={mesh,data,count:0,include(values){
      data.array.set(values,12*this.count++)
      geometry.boundingBox.union(box)
    }}
    batches.push(b)
    return b
  }
  const posts=batch('Trellis posts',supportTemplate(false,training),wood,2*windowSize)
  const wires=batch('Training wires',supportTemplate(true,training),wood,windowSize)
  const vines=Array.from({length:3},(_,v)=>[0,1,2].map(level=>
    batch('Grapevine '+v+' · '+level,vineTemplate(v,level,training),material,windowSize*span)
  ))

  function terrain(x,z){return heightAt?finite(heightAt(x,z),'heightAt result'):0}
  // Evaluate the available run independently to either side. Each arm
  // stays inside its half-cell, with extra space beside a timber post.
  function armWidth(room,besidePost,rng){
    const limit=room-(besidePost?Y.postClearance:Y.clearance)
    return Math.min(1.19,limit/Y.reach)*(.961+.039*rng())
  }
  function plant(i,k){
    const x=(i+.5)*row,a=Math.max(k*span,-half),b=Math.min((k+1)*span,half)
    const z0=Math.max(-extent,a*pitch),z1=Math.min(extent,b*pitch)
    const postX=lyre?x:x+inset
    const y0=terrain(postX,z0),y1=terrain(postX,z1)
    const slope=(y1-y0)/(z1-z0)
    const plants=[]
    for(let j=a;j<b;j++){
      const rng=random(cellSeed(seed,i,j))
      const end=Math.min((j+1)*pitch,z1)
      // Leave room for the oldest spur, the trunk's shallow curve and
      // the full depth of the forked support on both sides of each bay.
      const heel=double?(end-j*pitch)*.5:Math.min(.34*pitch,Math.max(j===a?.244:.15,pitch*.145))
      const z=j*pitch+heel+(rng()-.5)*Math.min(.069,pitch*.10)*jitter
      const chance=(cellSeed(seed^0x1ce8b35a,i,j)>>>0)/4294967296
      if(densityAt&&chance>=finite(densityAt(x,z),'densityAt result'))continue
      const scale=heightScaleAt?finite(heightScaleAt(x,z),'heightScaleAt result'):1
      if(scale<0)throw new RangeError('heightScaleAt must be nonnegative')
      if(scale===0)continue
      const exposure=windExposureAt?clamp(finite(windExposureAt(x,z),'windExposureAt result'),0,1):1
      const y=terrain(x,z)
      const phase=rng(),vigor=.5+.24*Math.sin(z*1.52+x*.74)+.16*Math.sin(x*1.15-z*.78)+.2*(phase-.5)
      const size=scale*Math.max(.26,1+heightVariation*(vigor+phase-1))
      const width=double?armWidth(end-z,j===b-1,rng):
        Math.min(1.34,Math.max(.10,end-z-.067)/run)*(.954+.046*rng())
      const back=double?armWidth(z-j*pitch,j===a,rng):1
      const railY=y0+slope*(z-z0)
      plants.push({variant:Math.floor(3*rng()),values:new Float32Array([
        x,y,z,size,railY-y,slope,rng()<.5?1:-1,back,exposure,vigor,phase,width
      ])})
    }
    function postAt(j,y,z){
      const tone=.78+.38*random(cellSeed(seed^0x2a591c6,i,j))()
      return {id:i+':'+j,values:new Float32Array([postX,y,z,1,0,tone,0,0,0,0,0,0])}
    }
    return {i,k,x,z0,z1,y0,y1,plants,ends:[postAt(a,y0,z0),postAt(b,y1,z1)],
      wire:new Float32Array([x,y0,z0,z1-z0,y1-y0,1,0,0,0,0,0,0])}
  }
  function move(x,z){
    ax=x;az=z
    for(const [id,slot] of active){
      if(Math.abs(slot.i-x)>across||Math.abs(slot.k-z)>reach)active.delete(id)
    }
    for(let i=Math.max(-nRows,x-across);i<=Math.min(nRows-1,x+across);i++){
      for(let k=Math.max(-nBays,z-reach);k<=Math.min(nBays-1,z+reach);k++){
        const id=i+':'+k
        if(!active.has(id))active.set(id,plant(i,k))
      }
    }
  }
  function update(camera,time,wind=.65,contact=null,debug=false){
    if(disposed)return
    const eye=state.update(camera,time,wind,contact,debug)
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(group.matrixWorld)
    if(valid&&clip.equals(previous))return
    const x=Math.floor(eye.x/row),z=Math.floor(eye.z/bay)
    if(ax!==x||az!==z)move(x,z)
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
    for(const b of batches){
      b.count=0
      b.mesh.geometry.boundingBox.makeEmpty()
    }
    placed.clear()
    const size=u.height.value/vineyardProfile.height
    for(const slot of active.values()){
      const {x,z0,z1,y0,y1,plants}=slot
      if(!plants.length)continue
      const dx=x-eye.x,dz=clamp(eye.z,z0,z1)-eye.z
      if(dx*dx+dz*dz>distance*distance)continue
      const spread=lyre?shoulder+.064+tilt*(post-cordon)*size:.10
      box.min.set(x-spread,Math.min(y0,y1)-(double?Y.buried:.10)*size,z0-.06)
      box.max.set(x+spread,Math.max(y0,y1)+(postHeight+.02)*size,z1+.06)
      if(frustum.intersectsBox(box)){
        wires.include(slot.wire)
        for(const support of slot.ends){
          if(placed.has(support.id))continue
          placed.add(support.id)
          posts.include(support.values)
        }
      }
      for(const {values,variant} of plants){
        const [,y,z,scale,grade,slope]=values
        const d2=dx*dx+(z-eye.z)**2
        if(d2>distance*distance)continue
        const base=y+grade+cordon*size,margin=Math.abs(slope)*1.48
        const radius=.59+.38*scale*scale
        const width=radius+(lyre?shoulder+tilt*1.17*scale*size:0)
        const left=double?-Y.reach*values[7]:0,right=(double?Y.reach:run)*values[11]
        box.min.set(x-width,Math.min(y-.07*size,base-.46-margin),z+left-radius)
        box.max.set(x+width,Math.max(y,base+(double?1.41:1.17)*size*scale+margin+.38),z+right+radius)
        if(!frustum.intersectsBox(box))continue
        const cross=lyre?Math.max(0,Math.abs(dx)-shoulder):dx
        const d=cross*cross+(z+(left+right)*.5-eye.z)**2+(eye.y-base-.22*scale*size)**2
        vines[variant][d<near*near?2:d<mid*mid?1:0].include(values)
      }
    }
    for(const {mesh,data,count} of batches){
      const g=mesh.geometry
      g.instanceCount=count
      mesh.visible=count>0
      if(!count)continue
      g.boundingBox.getBoundingSphere(g.boundingSphere)
      data.clearUpdateRanges()
      data.addUpdateRange(0,12*count)
      data.needsUpdate=true
    }
    previous.copy(clip)
    valid=true
  }
  function setHeight(meters){
    positive(meters,'height')
    if(u.height.value===meters)return
    u.height.value=meters
    valid=false
  }
  let lastRange=-1
  function setGrowth(stage){
    u.growth.value=unit(stage,'growth')
    const range=stage===0?0:stage<=.43?1:2
    if(lastRange===range)return
    lastRange=range
    for(const family of vines)for(const {mesh:{geometry}} of family){
      geometry.setDrawRange(0,geometry.userData.ranges[range])
    }
  }
  setGrowth(growth)
  function groundColorNode(xz){
    const track=cos(xz.x.mul(tau/row)).mul(.5).add(.5)
    const cover=smoothstep(.03,.44,track)
    const soil=mix(pigment(0x51371e),pigment(0x897247),cover)
    const moisture=sin(xz.x.mul(.91).add(xz.y.mul(1.37))).mul(.088).add(.90).sub(u.wet.mul(.32))
    // A little contact darkening directly under a stock. This shares
    // the receiving ground's vertex shader and follows the planting pitch.
    const heel=double?.5:Math.min(.34,Math.max(.15/pitch,.145))
    const foot=cos(xz.y.mul(tau/pitch).sub(tau*heel)).mul(.5).add(.5)
    const shade=smoothstep(.35,.99,foot).mul(float(1).sub(cover)).mul(.31)
    return centroid(soil.mul(moisture).mul(float(1).sub(shade)))
  }
  function dispose(){
    if(disposed)return
    disposed=true
    group.removeFromParent()
    for(const {mesh} of batches){
      mesh.removeFromParent()
      mesh.geometry.dispose()
    }
    map.dispose()
    material.dispose()
    wood.dispose()
    active.clear()
    placed.clear()
  }
  return {group,layout,update,setHeight,setGrowth,setConditions,dispose,groundColorNode}
}
