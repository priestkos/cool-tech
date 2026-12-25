// Cast concrete, slab floor and settled stones of the spillway study.
// Scenery only: the levels and the flow belong to connected.js.
import {BufferGeometry,DataTexture,Float32BufferAttribute,Group,InstancedMesh,LinearMipmapLinearFilter,
  Mesh,MeshStandardMaterial,Object3D,RepeatWrapping,SRGBColorSpace,Vector2} from 'three'
import {boulder,stoneSkin} from '../demo/boulder.js'
import {mix,noise,random,sat,smooth} from '../demo/seed.js'

const deep=-1.46,pool={minX:-5.5,maxX:5.5,minZ:-4.8,maxZ:6.5}
// Distance to the nearest pool wall. Rounded corners let the floor run round them.
function inset(x,z){
  const a=Math.max(0,1.9-Math.min(x-pool.minX,pool.maxX-x)),b=Math.max(0,1.9-Math.min(z-pool.minZ,pool.maxZ-z))
  return 1.9-Math.hypot(a,b)
}
/** Floor of the pool: level under the fall, rising softly to the walls. */
export const poolBed=(x,z)=>deep+.74*(1-smooth(-.1,1.9,inset(x,z)))

function pack(data,w,h,wrap){
  const map=new DataTexture(data,w,h)
  map.colorSpace=SRGBColorSpace
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=1006
  map.anisotropy=8
  if(wrap)map.wrapS=map.wrapT=RepeatWrapping
  map.needsUpdate=true
  return map
}
const put=(out,k,r,g,b)=>{out[k]=255*sat(r);out[k+1]=255*sat(g);out[k+2]=255*sat(b);out[k+3]=255}

// One metre repeats after 2.56 m. Broad clouds and few pores, no grain.
function castSkin(n=512,pores=1){
  const out=new Uint8Array(4*n*n)
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const u=i/n,v=j/n
    const cloud=.55*noise(4*u,4*v,3)+.3*noise(8*u+3,8*v,7)+.15*noise(32*u,32*v,31)
    const pore=pores*smooth(.86,.96,noise(128*u,128*v+9,127))*smooth(.5,.75,noise(8*u,8*v+5,7))
    const l=.86+(pores?.12:.06)*(cloud-.5)+.03*(noise(128*u,128*v,127)-.5)-.1*pore
    put(out,k,l*1.005,l,l*.985)
  }
  return pack(out,n,n,true)
}

// Large slabs in running bond. The joints are soft shadows, not lines, and
// fine silt covers them where the floor climbs to the walls.
function slabSkin(n=1024){
  const out=new Uint8Array(4*n*n),w=pool.maxX-pool.minX,d=pool.maxZ-pool.minZ
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const x=pool.minX+(i+.5)/n*w,z=pool.minZ+(j+.5)/n*d
    const sx=x+.016*(noise(2.1*x+20,2.1*z+20)-.5),sz=z+.016*(noise(2.1*x+50,2.1*z+50)-.5)
    const q=(sz+4.8)/1.42,row=Math.floor(q),p=(sx+5.5)/2.2+(row&1?.5:0),col=Math.floor(p)
    const gap=Math.min((p-col)*2.2,(1-p+col)*2.2,(q-row)*1.42,(1-q+row)*1.42)
    const tone=noise(col*3+.5,row*5+.5),warm=noise(col*7+.5,row*2+9.5)
    const cloud=.6*noise(.9*x+9,.9*z+9)+.4*noise(2.7*x+30,2.7*z+30)
    let l=.63+.17*(tone-.5)+.15*(cloud-.5)+.02*(noise(17*x+99,17*z+99)-.5)
    l*=1-.34*(1-smooth(.006,.05,gap))-.1*(1-smooth(.0,.24,gap))
    const r=l*(1.0+.05*(warm-.5)),b=l*(.97-.06*(warm-.5))
    const edge=inset(x,z)+.75*(noise(.8*x+70,.8*z+70)-.5)+.16*(noise(4*x+70,4*z+70)-.5)
    const silt=.88*smooth(1.5,.35,edge),s=.8+.12*(cloud-.5)+.04*(noise(11*x+60,11*z+60)-.5)
    put(out,k,mix(r,s,silt),mix(l,s*.94,silt),mix(b,s*.92,silt))
  }
  return pack(out,n,n)
}

// Box with rounded edges, cut finely enough to carry a torn waterline in its
// vertex colours. UVs are metres, so every block shows the same concrete.
function cast(blocks,levelAt){
  const position=[],normal=[],uv=[],color=[],index=[]
  for(const {at,size,tone=1} of blocks){
    const half=size.map(v=>v/2),r=Math.min(.022,...half)
    const cuts=size.map((s,a)=>{
      const h=half[a],list=[-h,-h+.35*r,-h+r],step=a===1?.035:.16,n=Math.min(a===1?60:72,Math.max(1,Math.ceil((s-2*r)/step)))
      for(let i=1;i<n;i++)list.push(-h+r+(s-2*r)*i/n)
      return list.concat(h-r,h-.35*r,h)
    })
    for(let axis=0;axis<3;axis++)for(const side of [-1,1]){
      const a=(axis+1)%3,b=(axis+2)%3,A=cuts[a],B=cuts[b],start=position.length/3
      for(const v of B)for(const u of A){
        const p=[0,0,0];p[axis]=side*half[axis];p[a]=u;p[b]=v
        const core=p.map((c,i)=>Math.max(r-half[i],Math.min(half[i]-r,c)))
        const n=p.map((c,i)=>c-core[i]),l=Math.hypot(...n)||1
        const N=n.map(c=>c/l),[x,y,z]=core.map((c,i)=>c+N[i]*r+at[i])
        position.push(x,y,z);normal.push(...N)
        const s=axis===0?z:x,t=axis===1?z:y
        uv.push(s/2.56+.37*axis+.21*at[0],t/2.56+.13*at[2])
        // Wet up to a torn line a hand above the water, darker right at it.
        const level=levelAt(x+.06*N[0],y,z+.06*N[2],N)
        let c=tone*(.97+.06*noise(1.3*s+40,1.3*t+40))
        if(level!==null){
          const line=level.y+level.splash*(.35+.9*noise(2.3*s+40,3.7*axis+9)+.3*noise(8*s+90,5))
          const wet=smooth(line+.05,line-.03,y)
          c*=1-.5*wet
        }
        color.push(c,c*(1-.004*(1-c)),c)
      }
      const w=A.length
      for(let j=0;j<B.length-1;j++)for(let i=0;i<w-1;i++){
        const o=start+j*w+i
        if(side>0)index.push(o,o+1,o+w,o+1,o+w+1,o+w)
        else index.push(o,o+w,o+1,o+1,o+w,o+w+1)
      }
    }
  }
  return shape(position,uv,index,color,normal)
}
function shape(position,uv,index,color,normal){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(position,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  if(color)g.setAttribute('color',new Float32BufferAttribute(color,3))
  g.setIndex(index)
  if(normal)g.setAttribute('normal',new Float32BufferAttribute(normal,3))
  else g.computeVertexNormals()
  return g
}
function floorShape(n=84){
  const position=[],uv=[],index=[]
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=mix(pool.minX,pool.maxX,i/n),z=mix(pool.minZ,pool.maxZ,j/n)
    position.push(x,poolBed(x,z),z);uv.push(i/n,j/n)
    if(i<n&&j<n){const o=j*(n+1)+i;index.push(o,o+n+1,o+1,o+1,o+n+1,o+n+2)}
  }
  return shape(position,uv,index)
}
// The yard around the tank runs out into the haze of the hills. A flat slab
// would end in a hard line against them.
function yardShape(haze){
  const position=[],uv=[],index=[],color=[],n=64
  const rings=[0,7,10,14,20,30,46,75,140]
  rings.forEach((r,j)=>{for(let i=0;i<=n;i++){
    const a=i/n*2*Math.PI,x=r*Math.cos(a),z=r*Math.sin(a),f=smooth(12,90,r)
    // Below the pool floor inside, at its old height outside.
    position.push(x,deep-.06,z);uv.push(x/7.68,z/7.68)
    for(const h of haze)color.push(mix(.6,h,f))
    if(i<n&&j<rings.length-1){const o=j*(n+1)+i;index.push(o,o+1,o+n+1,o+1,o+n+2,o+n+1)}
  }})
  return shape(position,uv,index,color)
}

// Rounded stones that rolled to the foot of the slope. [x, z, size, form, turn]
const stones=[[-4.25,-.95,.62,0,.4],[-3.7,-1.35,.34,1,2.1],[-4.5,-1.6,.3,2,4],[-4.65,2.35,.5,1,1],[-4.1,2.75,.27,2,3],
  [4.3,-2.6,.66,2,.8],[3.75,-2.95,.36,0,2.9],[4.65,-1.85,.3,1,5],[4.45,3.2,.56,0,3.6],[4.0,3.7,.3,1,.2],
  [2.95,.1,.3,2,1.7],[-1.15,2.5,.26,0,5.2],[1.95,4.55,.42,1,2.6],[2.4,4.85,.25,2,.9],[-2.9,4.6,.55,2,2.2],[-2.35,4.95,.28,0,4.4]]

export function buildSite(scene,blocks,levelAt,seed){
  const group=new Group(),gone=[]
  const own=x=>(gone.push(x),x)
  const add=(geometry,material,shadow)=>{
    const mesh=new Mesh(own(geometry),own(material))
    mesh.castShadow=shadow;mesh.receiveShadow=true
    group.add(mesh)
    return mesh
  }
  const skin=own(castSkin())
  add(cast(blocks,levelAt),new MeshStandardMaterial({color:0xa6aaad,map:skin,vertexColors:true,roughness:.78}),true)
  add(floorShape(),new MeshStandardMaterial({color:0xafb1b8,map:own(slabSkin()),roughness:.9}),false)
  add(yardShape([.62,.74,.86]),new MeshStandardMaterial({color:0xa9adb0,map:own(castSkin(256,0)),vertexColors:true,roughness:.95}),false)
  const stone=stoneSkin({side:160});own(stone.map);own(stone.normalMap)
  const material=own(new MeshStandardMaterial({...stone,color:0x9c9fa3,vertexColors:true,normalScale:new Vector2(.7,.7),roughness:.8}))
  const pose=new Object3D(),rand=random(seed+41)
  for(let k=0;k<3;k++){
    const list=stones.filter(s=>s[3]===k)
    const form=boulder({index:51+k,id:'spill-'+k,seed:seed*3+k*97,rock:k&1?'granite':'limestone',kind:'boulder',lod:'mid',
      weathering:.5,age:.7,transport:.8,worn:1})
    const mesh=new InstancedMesh(own(form.geometry(10)),material,list.length)
    list.forEach(([x,z,s,,turn],i)=>{
      pose.position.set(x,poolBed(x,z)+.13*s,z)
      pose.rotation.set(.3*(rand()-.5),turn,.3*(rand()-.5))
      pose.scale.set(s,.82*s,s)
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix)
    })
    mesh.castShadow=mesh.receiveShadow=true
    gone.push(mesh);group.add(mesh)
  }
  scene.add(group)
  return {dispose(){scene.remove(group);for(const x of gone)x.dispose()}}
}
