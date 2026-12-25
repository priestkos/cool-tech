// A glacier that ends in the sea: the broken front, the ice behind it and the
// bergs before it. Calving lives in calving.js. No clock of its own: every
// call of update(t) is a function of t, the list of events and `freeze`.
import {Group,InstancedMesh,Matrix4,Mesh,Quaternion,Vector3} from 'three'
import {hash01} from '../offshore/random.js'
import {bounds,box,clip,createMesher,measure,split,support,unit} from './convex.js'
import {blocks,chips,createFront,faces,noise,ramp,skyline} from './front.js'
import {createIceMaterial} from './solid.js'
import {createCove} from './cove.js'
import {createCalving,hideCells,iceGeometry} from './calving.js'

const sat=x=>x<0?0:x>1?1:x,mix=(a,b,t)=>a+(b-a)*t
// Light reaches a crack only after a way through ice: shade turns blue.
export function iceShade(open,dirt,out,at=4){
  const a=.15+.85*sat(open*1.2-.04)
  out[at]=a**1.5*mix(1,.27,dirt);out[at+1]=a**.95*mix(1,.25,dirt);out[at+2]=a**.62*mix(1,.25,dirt)
  return out
}
// What the ice is at each point: white where it has weathered, old and blue
// where it broke lately, where little light gets in and in a few lenses.
function painter(front,light){
  const v=new Float32Array(8),{waterline,size}=front
  // The way through a solid, straight in from a point of its skin.
  const through=(p,n,solid)=>{
    let way=40
    for(const f of solid){
      const c=-(f.n[0]*n[0]+f.n[1]*n[1]+f.n[2]*n[2])
      if(c>.05)way=Math.min(way,(f.n[0]*(f.pts[0]-p[0])+f.n[1]*(f.pts[1]-p[1])+f.n[2]*(f.pts[2]-p[2]))/c)
    }
    return Math.max(0,way)
  }
  return (p,q,n,face,solid)=>{
    const [x,y,z]=p,h=q[1]-waterline,rough=noise(x/6,y/9,z/6)
    const raw=face.kind===faces.fresh?ramp(.25,.5,noise(x/4/size+7,y/4/size,z/4/size)):0,seen=light.open(q[0],q[1],q[2],n),open=raw?Math.max(.5,seen):seen
    const lens=front.blue(x,y,z)*(n[1]<.5?1:.2)
    let thick=.15+.2*rough+.75*lens+.6*ramp(.34,.06,open)
    if(face.kind===faces.crack)thick+=.25+.5*(1-open)
    thick=mix(thick,1.15+.9*rough,raw)
    // The sea washes the foot clear.
    const wash=1-ramp(.3*size,(2.2+3*rough)*size,h)
    thick=mix(thick,1.3,.8*wash)
    const flat=face.kind===faces.top||face.kind===faces.chip,dirt=.5*front.dirt(x,y,z)*(1-raw)*(flat&&n[1]>.6?.3:1)
    v[0]=Math.max(.02,thick);v[1]=seen*Math.exp(-through(p,n,solid)/(3.2*size))
    v[2]=raw?0:ramp(.52,.8,n[1])*ramp(.25,.5,h/front.height)
    v[3]=.9*wash
    const a=.42+.58*sat(open*1.35)
    v[4]=a**1.25*mix(1,.5,dirt);v[5]=a**.8*mix(1,.47,dirt);v[6]=a**.5*mix(1,.44,dirt)
    return v
  }
}

// The sheet behind the towers: a bent river of ice with arched crevasses.
function iceField(front){
  const {size,depth,rows}=front,at=-(rows-1.3)*front.pitch
  const position=[],ice=[],color=[],index=[],v=[0,0,0,0,0,0,0],across=110
  const steps=[]
  for(let d=-at;d<depth;)steps.push(d),d+=size*Math.min(34,3.1+Math.max(0,d+at)*.028)
  const height=(x,z,w)=>{
    const d=Math.max(0,front.line(x)-z),c=front.valley(z),u=(x-c.x)/c.half
    const arch=d+46*size*u*u+9*size*(noise(x/34,z/60,3.5)-.5),near=1-ramp(80,420,d)
    const fall=Math.max(near,ramp(230,290,d)*(1-ramp(420,560,d)),ramp(790,850,d)*(1-ramp(1020,1200,d)))
    const L=size*mix(26,11.5,fall),k=arch/L,f=Math.abs(k-Math.floor(k)-.5)*2
    const cut=(1-ramp(0,.46,f))*mix(2.2,8.5,fall)*(.35+noise(x/24,Math.floor(k)*3.7,1.5))
    const l=(x+.35*arch)/(size*17),g=Math.abs(l-Math.floor(l)-.5)*2
    const side=(1-ramp(0,.4,g))*6*near*(.3+noise(Math.floor(l)*2.3,z/30,5.5))
    const deep=size*(cut+side)
    if(w)w.deep=sat(deep/(size*7))
    return front.surface(x,z)-deep-size*2*ramp(70,0,d)
  }
  const w={deep:0}
  for(const [j,d] of steps.entries())for(let i=0;i<=across;i++){
    const u=i/across*2-1,s=front.valley(-d),x=s.x+u*(s.half+14*size),z=-d+front.line(x)*ramp(260,40,d)
    position.push(x,height(x,z,w),z)
    const rock=.5*ramp(.82,1,Math.abs(u))*noise(x/9,z/14,2.5)+.3*ramp(.9,1,1-Math.abs(u-.22)*9)*noise(x/6,z/20,8)
    ice.push(.2+1.9*w.deep,.6,1-.8*ramp(.35,.9,w.deep),0)
    iceShade(1-.62*w.deep,rock,v);color.push(v[4],v[5],v[6])
    if(i&&j){
      const c=position.length/3-1,a=c-across-2
      index.push(a,c-1,a+1,a+1,c-1,c)
    }
  }
  const g=iceGeometry({position,normal:position,ice,color,index})
  // Seen from above, +y is the front side.
  for(let i=0;i<index.length;i+=3){const t=index[i+1];index[i+1]=index[i+2];index[i+2]=t}
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Solid ice behind the second row closes every slit to the land beyond.
function backing(front){
  const {size,width,bottom,waterline}=front,position=[],normal=[],ice=[],color=[],index=[],n=Math.ceil(width/(9*size)),m=5,v=[]
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
    const x=(i/n-.5)*width,z=front.line(x)-1.9*front.pitch,top=Math.min(front.surface(x,z),waterline+front.crest(x))-11*size
    position.push(x,mix(bottom,top,j/m),z-j*size+4*size*(noise(x/17,j*.9,3.3)-.5));normal.push(0,0,1)
    ice.push(1.6,.05,0,0);iceShade(.12+.2*j/m,0,v,0);color.push(v[0],v[1],v[2])
    if(i&&j){const c=i*(m+1)+j,a=c-m-1;index.push(a-1,c-1,c,a-1,c,a)}
  }
  return iceGeometry({position,normal,ice,color,index})
}

// Melting changed the body after it was cut: weigh the mesh itself, let it
// sink or rise to its draught, and smooth what lies under water.
function settle(g,density){
  const p=g.position,x=g.index,parts=[]
  for(let i=0;i<x.length;i+=3){
    const a=x[i]*3,b=x[i+1]*3,c=x[i+2]*3
    parts.push(-((p[b]-p[a])*(p[c+2]-p[a+2])-(p[b+2]-p[a+2])*(p[c]-p[a]))/6,p[a+1],p[b+1],p[c+1])
  }
  const above=y=>{let s=0;for(let i=0;i<parts.length;i+=4)s+=parts[i]*(Math.max(0,parts[i+1]-y)+Math.max(0,parts[i+2]-y)+Math.max(0,parts[i+3]-y));return s}
  let lo=Infinity,hi=-Infinity
  for(let i=1;i<p.length;i+=3){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i])}
  const all=above(lo)
  for(let k=0;k<26;k++){const y=(lo+hi)/2;if(above(y)/all>1-density)lo=y;else hi=y}
  for(let i=1;i<p.length;i+=3)p[i]-=lo
  const sums=new Map(),key=i=>((Math.round(p[i]*200)+32768)*65536+Math.round(p[i+1]*200)+32768)*65536+Math.round(p[i+2]*200)+32768
  for(let i=0;i<x.length;i+=3){
    const [a,b,c]=[x[i]*3,x[i+1]*3,x[i+2]*3]
    const ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
    for(const o of [a,b,c]){
      const k=key(o),s=sums.get(k)??[0,0,0]
      s[0]+=uy*vz-uz*vy;s[1]+=uz*vx-ux*vz;s[2]+=ux*vy-uy*vx;sums.set(k,s)
    }
  }
  for(let i=0;i<p.length;i+=3){
    const s=sums.get(key(i)),l=s&&Math.hypot(...s)
    // Above, only a real break keeps its edge. Crown and keel are worn round.
    if(l&&(p[i+1]<-.15||s[0]*g.normal[i]+s[1]*g.normal[i+1]+s[2]*g.normal[i+2]>.8*l))for(let k=0;k<3;k++)g.normal[i+k]=s[k]/l
  }
}

// Floating ice. The body is cut first, then weighed, so its draught is right.
export function berg({seed,length=20,blue=.5,step=1.2,density=.89}){
  const j=k=>hash01(seed,k,7),a=length*.5,b=length*(.34+.14*j(1)),c=length*(.42+.16*j(2))
  let s=box(-a,-c,-b,a,c,b,faces.weathered)
  // The crown is cut deeper than the keel, so it stands up in peaks.
  for(let k=0;k<24;k++){
    const t=2*Math.PI*j(10+k),e=k<5?.28+.42*j(30+k):-.9+1.35*j(30+k),n=unit(Math.cos(t)*Math.sqrt(1-Math.min(.9,e*e)),e,Math.sin(t)*Math.sqrt(1-Math.min(.9,e*e)))
    s=clip(s,n,support(s,n)-length*(k<5?.09+.2*j(50+k):.02+.14*j(50+k)),e>.55?faces.top:j(70+k)<blue?faces.fresh:faces.weathered)
  }
  for(let k=0;k<3;k++){
    const t=6.283*(j(90)+.37*k),n=unit((.25+.5*k*j(94+k))*Math.cos(t),1,(.25+.5*k*j(94+k))*Math.sin(t))
    s=clip(s,n,support(s,n)-length*(.05+.10*j(92+k)),faces.top)
  }
  // A saddle or a spire: cut one wedge out by splitting and dropping a part.
  const parts=[]
  const n=unit(Math.cos(6*j(3)),.12,Math.sin(6*j(3))),cut=split(s,n,(j(4)-.5)*.3*length,faces.crack)
  if(length>7&&cut[0]&&cut[1]){
    parts.push(cut[0])
    const low=unit(.5*(j(5)-.5),1,.5*(j(6)-.5))
    const shelf=clip(cut[1],low,support(cut[1],low)-length*(.1+.13*j(8)),faces.top)
    // The lower half steps down once more along a joint.
    const a=unit(Math.sin(6*j(3)),.08,-Math.cos(6*j(3))),two=split(shelf,a,(j(9)-.5)*.35*length,faces.crack)
    if(two[0]&&two[1]){
      const tilt=unit(.4*(j(60)-.5),1,.4*(j(61)-.5))
      parts.push(two[0],clip(two[1],tilt,support(two[1],tilt)-length*(.05+.09*j(62)),faces.fresh)||two[1])
    }else parts.push(shelf)
  }else parts.push(s)
  const total=parts.reduce((v,p)=>v+measure(p).volume,0)
  let lo=-length,hi=length
  for(let k=0;k<30;k++){
    const y=(lo+hi)/2,under=parts.reduce((v,p)=>{const q=clip(p,[0,1,0],y);return v+(q?measure(q).volume:0)},0)
    if(under/total<density)lo=y;else hi=y
  }
  const line=(lo+hi)/2,m=length/22,crown=parts.reduce((v,p)=>Math.max(v,bounds(p)[4]),-1e9)
  const shape=(p,q)=>{
    const [x,y,z]=p,l=Math.hypot(x,y,z)+1e-6,h=(y-line)/m
    // Waves cut a groove. Below it the body swells out, smooth from melting.
    // An older line from before it rolled runs tilted across the crown.
    const old=h-3.1-(x*Math.cos(6.283*j(67))+z*Math.sin(6.283*j(67)))/m*.24
    const groove=2.3*Math.exp(-(((h-.25)/.9)**2))-.7*ramp(-.5,-3,h)+(h>.8?.4*Math.exp(-((old/.6)**2)):0),sharp=h>0?.32:.4
    const k=m*(sharp*2.6*chips(x/m/5+z/m/7,y/m/4.6+z/m/9,seed%911)+sharp*1.1*(noise(x/m/3.1+seed%97,y/m/4,z/m/3.1)-.5)+2.4*(noise(x/m/8,y/m/8+seed%31,z/m/8)-.5)-groove)+(h>.6?m*(1.9*blocks(x/m/4.6+z/m/6,y/m/4.2+z/m/8,seed%907)+.9*blocks(x/m/1.9-z/m/2.4,y/m/2+z/m/3,seed%901)-1.1)*ramp(.6,2,h):0)
    // Under water melt has rounded everything off. The keel hangs to one side.
    const d=ramp(.2,-5,h),deep=Math.max(0,-h)*m/length,X=x/a,Y=(y-line)/(c+line),Z=z/b,e=Math.hypot(X,Y,Z)+1e-6
    const body=mix(1,(.80+.34*(noise(X*1.7+seed%61,Y*1.7,Z*1.7)-.5)*2)/e,.8*d)
    if(d>0){
      const K=.35*k*d
      q[0]=(x*body+x/l*K)*(1+.25*d*(j(64)-.3))+length*.34*deep*Math.cos(6.283*j(63))
      q[1]=(y-line)*mix(1,Math.min(1.25,body),d)*(1+.2*d*j(65))
      q[2]=(z*body+z/l*K)*(1+.25*d*(j(66)-.3))+length*.34*deep*Math.sin(6.283*j(63))
      const w=1-d
      q[0]=mix(q[0],x+x/l*k,w*w);q[2]=mix(q[2],z+z/l*k,w*w)
      return q
    }
    // Sun and spray take the corners off what stands above.
    const E=Math.hypot(x/a,(y-line)/Math.max(.1*length,crown-line),z/b)+1e-6,w=ramp(0,1.5,h),o=mix(1,(.93+.5*(noise(x/m/6.5+seed%41,y/m/6,z/m/6.5)-.5))/E,.25*w)
    q[0]=x*mix(1,o,.75)+x/l*k;q[2]=z*mix(1,o,.75)+z/l*k;q[1]=(y-line)*o+m*(h>0?.5:.9)*(noise(x/m/3,z/m/3,seed%13)-.5)
    return q
  }
  const v=new Float32Array(8)
  const g=createMesher(shape,(p,q,n,face)=>{
    const h=q[1]/m,raw=face.kind===faces.fresh?1:face.kind===faces.crack?.7:0,r=noise(p[0]/m/3,p[1]/m/3,p[2]/m/3+seed%7)
    const under=1-ramp(-1.2,1.4,h),band=ramp(.6,.72,noise(p[0]/m/11,p[1]/m/2.4+p[0]/m/9,p[2]/m/11))
    const deep=Math.max(raw*.9,under*(.5+.5*ramp(.25,.7,r)),band*.8,blue>.8?.75:0)
    v[0]=mix(.16+.2*r,1.15+.8*r,deep);v[1]=mix(.68,.07,deep)
    v[2]=h>.9?ramp(.5,.86,n[1]+.25*(r-.5))*(h-3.1-(p[0]*Math.cos(6.283*j(67))+p[2]*Math.sin(6.283*j(67)))/m*.24>.4?1:.35):0
    v[3]=Math.max(1-ramp(.2,1.6,h),.4*raw)
    iceShade(sat(.62+.38*n[1]+.1*h),0,v)
    // Light dies on its way down, red first, so the keel sinks into the dark.
    const d=Math.max(0,-q[1]);v[4]*=Math.exp(-.34*d);v[5]*=Math.exp(-.15*d);v[6]*=Math.exp(-.085*d)
    return v
  })
  for(const p of parts)g.add(p,step)
  settle(g,density)
  return {geometry:iceGeometry(g),draught:line+c,freeboard:parts.reduce((v,p)=>Math.max(v,bounds(p)[4]),-1e9)-line,submerged:density,
    radius:length/2,length}
}

const place=new Matrix4(),spin=new Quaternion(),where=new Vector3(),one=new Vector3(1,1,1),lean=new Quaternion(),axis=new Vector3()
/**
 * Glacier front in a cove. `sea` is a createOpenSea instance or any object
 * with heightAt(x,z,t); floating ice rides it, bursts go into it if it can.
 */
export async function createGlacier({renderer,material,seed=6138,width=720,height=56,depth=1800,waterline=0,sea=null,
  bergs=7,brash=900,events=null,detail=1}={}){
  if(!Number.isInteger(bergs)||bergs<0||bergs>40||!Number.isInteger(brash)||brash<0||brash>4500||!(detail>=.5&&detail<=3))
    throw RangeError('Invalid glacier detail')
  if(sea&&typeof sea.heightAt!=='function')throw TypeError('Expected a sea with heightAt')
  const front=createFront({seed,width,height,depth,waterline}),light=skyline(front),{size,rows,columns}=front
  const own=!material
  material??=await createIceMaterial({renderer,seed,scale:4.6*size,depth:1.05,thickness:.6,frost:.26,bubbles:.4,cracks:.42,leak:.35,crag:15*size,wind:[.5,.2],
    tint:[.085,.56,.80]})
  material.vertexColors=true
  const group=new Group();group.name='Glacier'
  const paint=painter(front,light),free=[]
  const mesh=(geometry,name,parent=group)=>{
    const m=new Mesh(geometry,material)
    m.name=name;m.castShadow=m.receiveShadow=true
    parent.add(m);free.push(geometry)
    return m
  }
  mesh(iceField(front),'Glacier field')
  mesh(backing(front),'Glacier core')

  // Sections of the front with three meshes each. Steps in metres by row.
  const levels=[[1,1.6,3,5],[3,4.8,6.5,8],[6,8,8,9]].map(l=>l.map(v=>v*size/detail)),reach=[112*size,620*size,Infinity]
  const span=Math.max(3,Math.round(columns/10)),sections=[],grouped=new Map()
  for(const c of front.cells){
    const k=Math.min(Math.floor(c.column/span),Math.ceil(columns/span)-1)
    if(!grouped.has(k))grouped.set(k,[])
    grouped.get(k).push(c)
  }
  for(const cells of grouped.values()){
    const x=cells.reduce((s,c)=>s+c.x,0)/cells.length
    sections.push({cells,x,z:front.line(x)-6,y:waterline+height*.4,lods:[],mesh:null,level:-1})
  }
  const gone=new Map()
  function build(section,level){
    if(section.lods[level])return section.lods[level]
    const g=createMesher(front.shape,paint),ranges=new Map()
    for(const c of section.cells){
      const h=levels[level][Math.min(3,c.row)],start=g.index.length
      for(const s of c.slabs)g.add(s,[h*1.25,h,h*1.25])
      ranges.set(c,[start,g.index.length-start])
    }
    const geometry=iceGeometry(g)
    free.push(geometry)
    return section.lods[level]={geometry,ranges,full:geometry.index.array.slice(),hidden:new Set()}
  }
  for(const s of sections){s.mesh=mesh(build(s,1).geometry,'Glacier front');s.level=1}
  const eye=new Vector3()
  let triangles=0
  function select(camera){
    for(const s of sections){
      let level=s.level
      if(camera){
        const half=width/sections.length/2,d=Math.hypot(Math.max(0,Math.abs(eye.x-s.x)-half),Math.max(0,Math.abs(eye.y-s.y)-height*.4),eye.z-s.z)
        level=d<reach[0]?0:d<reach[1]?1:2
      }
      const lod=build(s,level)
      hideCells(lod,s.cells,gone)
      if(!level)hideCells(s.lods[1],s.cells,gone)
      s.level=level;s.mesh.geometry=lod.geometry
    }
  }

  // Bergs keep clear of each other and of the wall.
  const floats=[]
  for(let i=0,tries=0;i<bergs&&tries<400;tries++){
    const j=k=>hash01(seed+311,tries,k),length=size*(i<2?30-7*i:7+13*j(1)**2)
    const x=(i<2?(i?.17:-.16)+.1*(j(2)-.5):j(2)-.5)*width*.8,z=front.line(x)+length+size*(i<2?62+40*j(3):26+170*j(3)**1.3)
    if(floats.some(f=>Math.hypot(f.x-x,f.z-z)<(f.length+length)*.9))continue
    const b=berg({seed:seed+i*101,length,blue:i===1?.95:.25+.4*j(4),step:Math.max(i<2?.3:.6,length/(i<2?60:13))/detail})
    floats.push({...b,x,z,yaw:6.283*j(5),phase:6.283*j(6),mesh:mesh(b.geometry,'Iceberg')})
    i++
  }
  // Brash: many small pieces in a loose band along the wall.
  const kinds=[],pieces=[]
  if(brash){
    for(let k=0;k<5;k++)kinds.push(berg({seed:seed+900+k*37,length:2,blue:[.1,.9,.3,.6,.2][k],step:1.2}).geometry)
    for(let i=0,tries=0;i<brash&&tries<brash*6;tries++){
      const j=k=>hash01(seed+77,tries,k),x=(j(1)-.5)*width*.96,d=size*(3+95*j(2)**2.1)
      const z=front.line(x)+d,r=size*(.22+1.35*j(3)**4)
      // Wind rows: bands with open water between them.
      if(noise(x/46,z/13,seed%53)+.35*(1-d/(98*size))<.52+.22*j(4))continue
      if(floats.some(f=>Math.hypot(f.x-x,f.z-z)<f.length*.62))continue
      pieces.push({x,z,r,yaw:6.283*j(5),phase:6.283*j(6),kind:i%5,tilt:.25*(j(7)-.5)});i++
    }
  }
  const fields=kinds.map((geometry,k)=>{
    const list=pieces.filter(p=>p.kind===k),m=new InstancedMesh(geometry,material,Math.max(1,list.length))
    m.count=list.length;m.name='Brash ice';m.renderOrder=1;m.castShadow=false;m.receiveShadow=true;m.frustumCulled=false
    group.add(m);free.push(geometry)
    return {mesh:m,list}
  })

  const height0=(x,z,t)=>sea?sea.heightAt(x,z,t):waterline
  // A body feels the mean surface below it, not each ripple.
  const ride=(x,z,r,t,out)=>{
    const a=height0(x+r,z,t),b=height0(x-r,z,t),c=height0(x,z+r,t),d=height0(x,z-r,t)
    out.y=(a+b+c+d)/4;out.sx=(a-b)/(2*r);out.sz=(c-d)/(2*r)
    return out
  }
  // Small ice and sheet ice share the height of a few points: a 9 m lattice,
  // read once per moment and blended in between. Swell fades out where it is
  // under a pixel. Only the ring of a fall reaches everything.
  const nodes=new Map(),cell=9*size,ring=(x,z,t)=>sea?.ringAt?.(x,z,t)??0
  let moment=NaN,seen=false
  const node=(i,j,t)=>{
    const k=i*65536+j
    let y=nodes.get(k)
    if(y===undefined)nodes.set(k,y=height0(i*cell,j*cell,t)-ring(i*cell,j*cell,t)-waterline)
    return y
  }
  const near=(x,z)=>seen?1-ramp(70*size,100*size,Math.hypot(x-eye.x,z-eye.z)):1
  const level=(x,z,t)=>{
    if(!sea)return waterline
    if(t!==moment){nodes.clear();moment=t}
    const w=near(x,z)
    let y=waterline+ring(x,z,t)
    if(w>0){
      const i=Math.floor(x/cell),j=Math.floor(z/cell),u=x/cell-i,v=z/cell-j
      y+=w*((node(i,j,t)*(1-u)+node(i+1,j,t)*u)*(1-v)+(node(i,j+1,t)*(1-u)+node(i+1,j+1,t)*u)*v)
    }
    return y
  }
  const calving=createCalving({front,light,paint,material,renderer,sea,ride,height:level,near})
  group.add(calving.object)
  const cove=await createCove({front,renderer,material,walls:sections.map(s=>s.lods[1].geometry),floats,height:level,seed})
  group.add(cove.object)
  const q={},amount=own?material.userData.uniforms.amount.value:null
  let time=0,frozen=0,disposed=false,stamp=-1
  function update(t,{camera=null,freeze=frozen,sun,shade}={}){
    if(disposed)throw Error('Glacier has been disposed')
    if(!Number.isFinite(t))throw RangeError('Expected finite elapsed seconds')
    if(!(freeze>=0&&freeze<=1))throw RangeError('freeze runs from 0 to 1')
    time=t;frozen=freeze;moment=NaN;seen=!!camera
    if(camera)camera.getWorldPosition(eye)
    gone.clear()
    calving.update(t,{camera,gone,sun,shade})
    cove.update(t,freeze,gone,calving.events)
    if(amount)amount.y=.26+.16*freeze
    select(camera)
    const still=1-freeze,rough=calving.rough(t)
    for(const f of floats){
      ride(f.x,f.z,f.radius*.6,t,q)
      const heave=mix(waterline,q.y,.85),rock=.016*still
      lean.setFromAxisAngle(axis.set(q.sz,0,-q.sx).normalize(),Math.min(.12,.55*Math.hypot(q.sx,q.sz)))
      if(!Number.isFinite(lean.x))lean.identity()
      spin.setFromAxisAngle(axis.set(Math.cos(f.phase),0,Math.sin(f.phase)),rock*Math.sin(t*.52+f.phase))
      lean.multiply(spin).multiply(spin.setFromAxisAngle(axis.set(0,1,0),f.yaw+.03*still*Math.sin(t*.043+f.phase)))
      f.mesh.matrixAutoUpdate=false
      f.mesh.matrix.compose(where.set(f.x,heave+.06*still*Math.sin(t*.7+f.phase),f.z),lean,one);f.mesh.matrixWorldNeedsUpdate=true
    }
    for(const {mesh:m,list} of fields){
      let moved=false
      for(const [i,p] of list.entries()){
        // Centimetres of heave are under a pixel out there: let it lie still.
        const w=near(p.x,p.z),rest=!rough&&!w
        if(rest&&p.rest)continue
        p.rest=rest;moved=true
        if(rest){
          lean.setFromAxisAngle(axis.set(Math.cos(p.phase),0,Math.sin(p.phase)),p.tilt).multiply(spin.setFromAxisAngle(axis.set(0,1,0),p.yaw))
          m.setMatrixAt(i,place.compose(where.set(p.x,waterline,p.z),lean,axis.set(p.r,p.r,p.r)))
          continue
        }
        const y=level(p.x,p.z,t)
        lean.setFromAxisAngle(axis.set(Math.cos(p.phase),0,Math.sin(p.phase)),p.tilt+.13*still*w*Math.sin(1.3*t+p.phase))
        lean.multiply(spin.setFromAxisAngle(axis.set(0,1,0),p.yaw))
        m.setMatrixAt(i,place.compose(where.set(p.x,y,p.z),lean,axis.set(p.r,p.r,p.r)))
      }
      if(moved)m.instanceMatrix.needsUpdate=true
    }
    triangles=0
    group.traverse(o=>{if(o.isMesh&&o.visible)triangles+=(o.geometry.index?.count??0)/3*(o.isInstancedMesh?o.count:1)})
    // Shadows stand still unless ice moves.
    const next=calving.stamp(t)+1e6*freeze
    const changed=next!==stamp
    stamp=next
    return changed
  }
  /** Lighter meshes for small passes such as the mirror of the sea. */
  function simple(on){calving.simple(on);cove.simple(on);for(const s of sections)if(!s.level)s.mesh.geometry=s.lods[on?1:0].geometry}
  /** Break a piece off: `at` in seconds, `where` in metres along the front, size 0..1. */
  const calve=(at,options)=>calving.add(at,options)
  function dispose(){
    if(disposed)return
    disposed=true;group.removeFromParent();calving.dispose();cove.dispose()
    for(const g of new Set(free))g.dispose()
    for(const f of fields)f.mesh.dispose()
    if(own)material.dispose()
  }
  try{for(const e of events??[])calve(e.at,e)}
  catch(error){dispose();throw error}
  return {object:group,material,front,bergs:floats,update,calve,simple,dispose,
    get events(){return calving.events},
    get stats(){return {triangles,sections:sections.map(s=>s.level),bergs:floats.length,brash:pieces.length,time,freeze:frozen}}}
}
