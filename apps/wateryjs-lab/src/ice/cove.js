// What cold does to the water before a glacier: thin sheet ice closes in from
// the wall and around the bergs, meltwater falls stop and turn to ice, and
// icicles hang from the sea caves. Everything here is a function of `freeze`.
import {BufferAttribute,DataTexture,DoubleSide,DynamicDrawUsage,Group,LinearFilter,LinearMipmapLinearFilter,Mesh,MeshBasicMaterial,RepeatWrapping,
  RGBAFormat,BufferGeometry} from 'three'
import {hash01} from '../offshore/random.js'
import {box,clip,createMesher,measure,split} from './convex.js'
import {faces,noise,ramp} from './front.js'
import {createIcicles} from './icicles.js'
import {iceGeometry} from './calving.js'

const mix=(a,b,t)=>a+(b-a)*t
// The seaward point of the wall at each (x,y), found in the finished meshes.
export function wallAt(geometries,points){
  const out=points.map(()=>-Infinity)
  for(const g of geometries){
    const p=g.attributes.position.array,index=g.index.array,b=g.boundingSphere
    const near=points.flatMap(([x],i)=>Math.abs(x-b.center.x)<b.radius?[i]:[])
    if(!near.length)continue
    for(let i=0;i<index.length;i+=3){
      const a=3*index[i],c=3*index[i+1],d=3*index[i+2]
      const ax=p[a],ay=p[a+1],ux=p[c]-ax,uy=p[c+1]-ay,vx=p[d]-ax,vy=p[d+1]-ay,det=ux*vy-uy*vx
      if(Math.abs(det)<1e-9)continue
      const x0=ax+Math.min(0,ux,vx),x1=ax+Math.max(0,ux,vx),y0=ay+Math.min(0,uy,vy),y1=ay+Math.max(0,uy,vy)
      for(const k of near){
        const x=points[k][0],y=points[k][1]
        if(x<x0||x>x1||y<y0||y>y1)continue
        const s=((x-ax)*vy-(y-ay)*vx)/det,t=((y-ay)*ux-(x-ax)*uy)/det
        if(s>=0&&t>=0&&s+t<=1)out[k]=Math.max(out[k],p[a+2]+s*(p[c+2]-p[a+2])+t*(p[d+2]-p[a+2]))
      }
    }
  }
  return out
}
function streaks(seed){
  const w=32,h=256,data=new Uint8Array(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=(i+.5)/w,v=j/h,wrap=(f,q)=>{const a=noise(u*q,v*f,seed%89),b=noise(u*q,(v-1)*f,seed%89);return mix(a,b,v)}
    const a=.6*wrap(5,11)+.4*wrap(17,19),edge=Math.sin(Math.PI*u)**.6,k=4*(j*w+i)
    data[k]=data[k+1]=data[k+2]=Math.round(255*(.72+.28*a));data[k+3]=Math.round(255*edge*ramp(.2,.5,a))
  }
  const map=new DataTexture(data,w,h,RGBAFormat)
  map.wrapT=RepeatWrapping;map.generateMipmaps=true;map.minFilter=LinearMipmapLinearFilter;map.magFilter=LinearFilter;map.needsUpdate=true
  return map
}

export async function createCove({front,renderer,material,walls,floats,height,seed}){
  const {size,width,waterline}=front,group=new Group(),free=[],h=(a,b,c)=>hash01(seed^0x3d1,a*131+b,c)
  group.name='Cove'
  // Sheet ice: flat cells of a jittered grid. Each has its own moment.
  const step=9*size,nx=Math.ceil(width*.97/step),nz=8,site=(i,j)=>{
    const x=(i+.5+.8*(h(i,j,1)-.5)-nx/2)*step
    return [x,front.line(x)+(j+.35+.8*(h(i,j,2)-.5))*step]
  }
  const plates=[],g=createMesher((p,q)=>{q[0]=p[0];q[1]=p[1];q[2]=p[2]},(p,q,n)=>{const s=n[1]*ramp(.56,.74,noise(p[0]/19,p[2]/19,9)),k=noise(p[0]/31,p[2]/23,6);return [.5+1.1*k,.25+.4*noise(p[0]/7,p[2]/7,4),s,.5,.34+.5*s+.2*k,.62+.3*s+.12*k,.80+.2*s]})
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const [x,z]=site(i,j)
    if(floats.some(f=>Math.hypot(f.x-x,f.z-z)<f.length*.55))continue
    let s=box(x-1.3*step,-.12,z-1.3*step,x+1.3*step,.13,z+1.3*step)
    s[2].hidden=true
    for(let a=-2;a<=2&&s;a++)for(let b=-2;b<=2&&s;b++)if(a||b){
      const [X,Z]=site(i+a,j+b),dx=X-x,dz=Z-z,l=Math.hypot(dx,dz)
      s=clip(s,[dx/l,0,dz/l],(dx*(X+x)+dz*(Z+z))/2/l-.16*size*(.4+h(Math.min(i,i+a)+Math.max(i,i+a),Math.min(j,j+b)+Math.max(j,j+b),9)))
    }
    if(!s)continue
    const around=floats.reduce((m,f)=>Math.max(m,1-Math.hypot(f.x-x,f.z-z)/(f.length*1.7)),0)
    // Still water by the wall and in the lee of bergs goes first.
    const at=Math.max(.03,Math.min(.8,.06+.72*(j+.5)/nz-.35*around+.34*(noise(x/60,z/30,seed%71)-.5)+.06*h(i,j,3)))
    // Each plate already holds the cracks it will break along one day.
    let parts=[s]
    for(let k=0;k<2;k++){
      const t=Math.PI*(h(i,j,4)+.5*k+.2*h(i,j,5+k)),n=[Math.cos(t),0,Math.sin(t)]
      parts=parts.flatMap(q=>{const c=split(q,n,n[0]*x+n[2]*z+step*.3*(h(i,j,7+k)-.5));return c[0]&&c[1]?c:[q]})
    }
    for(const [k,q] of parts.entries()){
      const m=measure(q),from=g.position.length/3
      g.add(q,0);plates.push({x,z,cx:m.x,cz:m.z,from,to:g.position.length/3,at,spin:2.4*(h(i,j,20+k)-.5),away:.6+.8*h(i,j,30+k)})
    }
  }
  const sheet=iceGeometry(g),flat=sheet.attributes.position.array.slice(),position=sheet.attributes.position
  position.setUsage(DynamicDrawUsage);free.push(sheet)
  const cover=new Mesh(sheet,material)
  cover.name='Sheet ice';cover.receiveShadow=true;cover.frustumCulled=false;cover.visible=false
  group.add(cover)

  // Meltwater: a few thin falls that follow the wall.
  const map=streaks(seed),melt=new MeshBasicMaterial({map,transparent:true,depthWrite:false,side:DoubleSide,color:0xb9d4e4,opacity:.6}),falls=[],rows=26,strands=9,ring=6
  const count=Math.max(2,Math.round(width/130)),places=Array.from({length:count},(_,k)=>{
    const x=((k+.25+.5*h(k,1,5))/count-.5)*width*.86
    return {x,top:waterline+front.crest(x)*(.5+.22*h(k,2,5)),wide:size*(.5+.8*h(k,3,5))}
  })
  const spots=places.flatMap(p=>Array.from({length:rows+1},(_,i)=>[p.x+size*1.3*(noise(i*.34,p.x,2)-.5)*(i/rows),mix(p.top,waterline-.4,i/rows)]))
  const found=wallAt(walls,spots)
  for(const [k,p] of places.entries()){
    // Water leaves the wall at a ledge and falls clear of it.
    const line=spots.slice(k*(rows+1),(k+1)*(rows+1)).map(([x,y],i)=>[x,y,found[k*(rows+1)+i]])
    let z=-Infinity
    for(const a of line){z=Math.max(Number.isFinite(a[2])?a[2]:z,z);a[2]=z+.25*size}
    if(!Number.isFinite(line[0][2]))continue
    const vertices=[],uv=[],index=[]
    line.forEach(([x,y,q],i)=>{const w=p.wide*(.5+.8*i/rows)/2;for(const e of [-1,1]){vertices.push(x+e*w,y,q);uv.push(e*.5+.5,(p.top-y)/(16*size))}
      if(i){const a=2*i;index.push(a-2,a,a-1,a-1,a,a+1)}})
    const geometry=new BufferGeometry()
    geometry.setAttribute('position',new BufferAttribute(new Float32Array(vertices),3));geometry.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));geometry.setIndex(index)
    const mesh=new Mesh(geometry,melt)
    mesh.renderOrder=5;mesh.name='Meltwater';group.add(mesh);free.push(geometry)
    falls.push({line,wide:p.wide,mesh,flat:new Float32Array(vertices),k})
  }
  // Frozen falls: tapering strands that start at the sides and close inwards.
  const frozen={position:[],normal:[],ice:[],color:[],index:[]},rods=[]
  for(const f of falls)for(let s=0;s<strands;s++){
    const u=(s+.5)/strands*2-1,at=.12+.42*(1-Math.abs(u))+.1*h(f.k,s,7)
    for(let i=0;i<=rows;i++)for(let r=0;r<ring;r++){
      const o=frozen.position.length/3
      frozen.position.push(0,0,0);frozen.normal.push(Math.cos(r/ring*6.283),0,Math.sin(r/ring*6.283));frozen.ice.push(.35+.5*noise(i*.7,s,3),.3*noise(i,s,5),0,.4);frozen.color.push(1,1,1)
      const n=o-r+(r+1)%ring
      if(i)frozen.index.push(o-ring,n,o,o-ring,n-ring,n)
    }
    rods.push({f,u,at,phase:h(f.k,s,8)})
  }
  let solid=null
  if(rods.length){
    const geometry=iceGeometry(frozen)
    solid=new Mesh(geometry,material);solid.name='Frozen falls';solid.frustumCulled=false;solid.visible=false;solid.castShadow=solid.receiveShadow=true
    group.add(solid);free.push(geometry)
  }
  // Icicles along the roofs of the sea caves and below the waterfalls' ledges.
  const combs=[]
  for(const [i,c] of front.caves.entries()){
    const arc=Array.from({length:13},(_,k)=>{const u=(k/6-1)*.86;return [c.x+u*c.r,waterline+c.h*Math.sqrt(1-u*u)+.6*size]}),z=wallAt(walls,arc)
    const anchors=arc.flatMap(([x,y],k)=>Number.isFinite(z[k])?[{position:[x,y,z[k]-.35*size],normal:[0,0,1],share:1}]:[])
    if(anchors.length<2)continue
    const comb=await createIcicles({renderer,material,seed:seed+i,anchors:{line:anchors},count:44,length:[.5*size,.62*c.h],radius:[.06*size,.34*size],scale:3*size,depth:1.1,drop:0})
    comb.x=c.x;combs.push(comb);group.add(comb.object)
  }
  // Water and icicles go with the wall they hang on.
  const lost=(x,gone)=>{for(const c of gone.keys())if(c.row===0&&Math.abs(c.x-x)<9*size)return true;return false}
  let last=-1,taken=-1
  function update(t,freeze,gone=new Map(),events=[]){
    let mark=0
    for(const [i,f] of falls.entries()){f.lost=lost(f.line[0][0],gone);if(f.lost)mark+=2**i}
    if(mark!==taken){taken=mark;last=-1}
    map.offset.y=(t*.62)%1
    for(const f of falls){
      const open=1-ramp(.1,.8,freeze),a=f.mesh.geometry.attributes.position
      f.mesh.visible=f.shown=open>.01&&!f.lost
      if(freeze===last)continue
      for(let i=0;i<=rows;i++)for(const e of [0,1]){const o=3*(2*i+e),x=f.line[i][0];a.array[o]=x+(f.flat[o]-x)*open}
      a.needsUpdate=true
    }
    if(solid&&freeze!==last){
      const a=solid.geometry.attributes.position
      let any=false
      for(const [k,s] of rods.entries())for(let i=0;i<=rows;i++){
        // Each strand thickens from its root downwards.
        const v=i/rows,grown=s.f.lost?0:ramp(s.at+.25*v,s.at+.25*v+.2,freeze),[x,y,z]=s.f.line[i]
        const r=grown*s.f.wide*(.20+.10*noise(i*.8,s.phase*40,1))*(1-.25*v)
        any||=grown>0
        for(let j=0;j<ring;j++){
          const o=3*((k*(rows+1)+i)*ring+j),w=j/ring*6.283
          a.array[o]=x+s.u*s.f.wide*(.42+.35*v)+Math.cos(w)*r;a.array[o+1]=y;a.array[o+2]=z-.1*size+Math.sin(w)*r*.8
        }
      }
      solid.visible=any;a.needsUpdate=true
    }
    cover.visible=freeze>.03
    if(cover.visible){
      const p=position.array,hits=events.filter(e=>e.impact&&t>e.impact.t-.4)
      for(const a of plates){
        const grown=ramp(a.at,a.at+.17,freeze)
        let ox=0,oz=0,turn=0,worn=1
        for(const {impact:e,size:power} of hits){
          // The fall opens a pool. Fragments are thrown outwards and ground down.
          const dx=a.cx-e.x,dz=a.cz-e.z,d=Math.hypot(dx,dz)+.01,R=size*mix(16,44,power),u=t-e.t+.4-d/(26*size)
          if(d>R||u<=0)continue
          const k=1-Math.exp(-.8*u),push=k*(R*1.05-d)*a.away
          ox+=dx/d*push;oz+=Math.abs(dz/d)*push;turn+=a.spin*k;worn*=1-k*(.25+.6*(1-d/R))
        }
        const X=a.cx+ox,Z=a.cz+oz,y=grown>0?(worn<1?height(X,Z,t):height(a.x,a.z,t))-.09*(1-grown):-99,c=Math.cos(turn)*worn,s=Math.sin(turn)*worn
        for(let i=a.from,o=3*a.from;i<a.to;i++,o+=3){
          const lx=a.x+(flat[o]-a.x)*grown-a.cx,lz=a.z+(flat[o+2]-a.z)*grown-a.cz
          p[o]=X+lx*c-lz*s;p[o+1]=y+flat[o+1];p[o+2]=Z+lx*s+lz*c
        }
      }
      position.needsUpdate=true
    }
    for(const c of combs){c.set({freeze,seconds:t});c.object.visible=freeze>0&&!lost(c.x,gone)}
    last=freeze
  }
  // Thin water on the wall does not show in the mirror of the sea.
  function simple(on){for(const f of falls)f.mesh.visible=on?false:f.shown}
  return {object:group,update,simple,plates,dispose(){group.removeFromParent();for(const f of free)f.dispose();for(const c of combs)c.dispose();map.dispose();melt.dispose()}}
}
