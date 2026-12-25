import { BufferGeometry,Color,DoubleSide,InstancedMesh,MeshStandardMaterial,Object3D } from 'three'
import { random,turn } from './seed.js'
import { readPlant } from './plant-data.js'
export const species = {whiteWaterLily:2,waterCrowfoot:1,yellowIris:1,woodFern:1,butterbur:1,sedge:1}

// Six instancing prototypes baked from WeedsJS. The scene owns all GPU
// resources. Only the small packed input survives a change of scene.
let packed, detail, loading
export async function preparePlants() {
  if(packed)return
  const response = await fetch(new URL('./land/plants.bin',import.meta.url))
  if (!response.ok) throw Error('Could not load the bank plants')
  packed = await response.arrayBuffer()
}
export async function prepareDetail(){
  if(detail)return
  loading??=fetch(new URL('./land/banks.bin',import.meta.url)).then(response=>{
    if(!response.ok)throw Error('Missing close-up bank plants')
    return response.arrayBuffer()
  })
  try{detail=await loading}
  catch(error){loading=null;console.warn('Using standard bank detail',error)}
}
function unpack(dusk,close=false) {
  const result = {}
  let offset = 0
  for(const name of Object.keys(species)) {
    if(close&&species[name]===2)continue
    const g=new BufferGeometry()
    offset=readPlant(close?detail:packed,offset,g)
    const {position:{array:position,count:n},color:{array:color}}=g.attributes
    if(dusk&&(name==='whiteWaterLily'||name==='waterCrowfoot')){
      // The evening key is orange already: keep the leaf green, blush the
      // petals, and let only the free edge of a leaf catch the warm light.
      const faces=g.index.array,count=faces.length,edges=new Map()
      const spot=i=>position[3*i]+','+position[3*i+1]+','+position[3*i+2]
      for(let k=0;k<count;k++){
        const a=spot(faces[k]),b=spot(faces[k%3===2?k-2:k+1]),id=a<b?a+'/'+b:b+'/'+a
        edges.set(id,edges.has(id)?null:[a,b])
      }
      const rim=new Set([...edges.values()].flatMap(e=>e??[]))
      for(let i=0;i<n;i++){
        const [r,g,b]=color.subarray(3*i,3*i+3),l=.34*r+.66*g
        if(b>.45*Math.max(r,g))color.set([r*1.12,g*.94,b*1.06],3*i)
        else if(r<.3)color.set(rim.has(spot(i))?[l*.95,l*1.4,l*.7]:[l*.04,l*1.75,l*.72],3*i)
      }
    }else{
      // Real leaves are olive rather than emerald: lend the green some red.
      for(let k=0;k<3*n;k+=3){
        const [r,v,b]=color.subarray(k,k+3)
        if(v>r&&v>b)color.set([r+.4*(v-r),v*.9,b*.7],k)
      }
    }
    result[name]=g
  }
  return result
}

// Only swap shared prototypes. Placements and the floating pad animation
// belong to the scene and must survive a quality change.
export function bankDetail(scene,lake,ultra){
  const close=!!(ultra&&detail)
  let types
  for(const mesh of scene.children){
    if(!mesh.isInstancedMesh||species[mesh.name]!==1||!!mesh.userData.close===close)continue
    types??=unpack(lake,close)
    mesh.geometry.dispose()
    mesh.geometry=types[mesh.name]
    mesh.boundingSphere=mesh.boundingBox=null
    mesh.userData.close=close
  }
  return !!types
}

export function aquaticPlants(scene,{seed,lake,center,bed,light,shelf,clear}) {
  const rng=random(seed+751), types=unpack(lake), transform=new Object3D()
  const spots=Object.fromEntries(Object.keys(types).map(name=>[name,[]]))
  const pigment=new Color(),floaters=[]
  function plant(name,x,y,z,size) {
    spots[name].push([x,y,z,size,rng()*turn])
  }
  if (lake) {
    const pads=[]
    for(const [x,z,r] of [[3.92,1.58,0.84],[2.34,1.97,0.51],[3.62,-0.94,1.02],[0.06,-3.81,1.6],[-1.2,0.32,1.31]]) {
      for(let j=0;j<20;j++){
        const a=turn*rng(), d=r*Math.sqrt(rng()), px=x+d*Math.cos(a),pz=z+d*Math.sin(a)
        if(bed(px,pz)>-0.09) continue
        const large=rng()<0.45, size=(0.62+0.38*rng())*Math.min(1,r+0.32)
        // A study clearing removes pads after their draws; others stay put.
        if(clear?.(px,pz))continue
        const space=size*(large?0.31:0.11)
        if(pads.some(([u,v,s])=>(px-u)**2+(pz-v)**2<(space+s)**2))continue
        pads.push([px,pz,space])
        plant(large?'whiteWaterLily':'waterCrowfoot',px,0,pz,size)
      }
    }
  }
  // Walk each bank until the root touches the specified wetness band.
  for(const side of [-1,1]) for(let i=0;i<42;i++){
    const z=2.15-(i+rng())*0.215, mid=center(z), water=shelf(z)
    let d=lake?2.45:0.86
    while(d<7 && bed(mid+d*side,z)<water-0.035)d+=0.041
    if(d>=7)continue
    for(const [kind,offset,scale] of [['sedge',0,0.69],['woodFern',0.32,0.68],['butterbur',0.62,0.57],['yellowIris',-0.025,0.59]]){
      if(kind==='butterbur' && rng()<0.73 || kind==='yellowIris' && rng()<0.83)continue
      const x=mid+side*(d+offset+0.22*rng()), y=bed(x,z), size=scale*(0.56+0.75*rng())
      // A study can keep an open bank without changing the other draws.
      if(clear?.(x,z))continue
      plant(kind,x,y-0.025,z,size)
    }
  }
  // Both far ends of the lake have green banks too. Fewer, larger plants:
  // from mid-lake they only need to break the edge of the earth.
  if(lake)for(const side of [-1,1]) for(let i=0;i<56;i++){
    const z=i<34?-6.8-(i+rng())*.235:4.8+(i-34+rng())*.42, mid=center(z)
    let d=1.2
    while(d<9 && bed(mid+d*side,z)<-.02)d+=.05
    if(d>=9)continue
    for(const [kind,offset,scale] of [['sedge',.05,1.3],['butterbur',.95,1.15]]){
      if(rng()<.3)continue
      const x=mid+side*(d+offset+.5*rng())
      if(!clear?.(x,z))plant(kind,x,bed(x,z)-.03,z,scale*(.7+.6*rng()))
    }
  }
  const material=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:0.77})
  // Seen against the sun a glossy pad turns wholly orange.
  const matt=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:1})
  for(const [name,instances] of Object.entries(spots)) {
    if(!instances.length)continue
    const pads=lake&&(name==='whiteWaterLily'||name==='waterCrowfoot')
    const m=new InstancedMesh(types[name],pads?matt:material,instances.length)
    m.name=name
    if(name==='whiteWaterLily'||name==='waterCrowfoot')floaters.push(m)
    for(const [i,[x,y,z,s,a]] of instances.entries()) {
      transform.position.set(x,y,z)
      transform.rotation.set(0,a,0)
      transform.scale.setScalar(s)
      transform.updateMatrix()
      m.setMatrixAt(i,transform.matrix)
      // The far banks stay one quiet dark mass below the wood.
      const far=lake&&(z<-6.8||z>4.4)
      const l=(0.55+0.57*light(x,z))*(lake?1.31:1.01)
      m.setColorAt(i,far?pigment.setRGB(l*.55,l*.53,l*.56):pigment.setRGB(l*1.03,l,l*0.9))
    }
    m.castShadow=m.receiveShadow=true
    scene.add(m)
  }
  if(!floaters.length)return null
  let last
  return (water,t)=>{
    if(last===t)return
    last=t
    for(const mesh of floaters){
      const array=mesh.instanceMatrix.array
      for(let k=0;k<array.length;k+=16){
        const x=array[k+12],z=array[k+14]
        const span=mesh.name==='whiteWaterLily'?.116:.036
        const base=water.heightAt(x,z,t)
        const sx=(water.heightAt(x+span,z,t)-water.heightAt(x-span,z,t))/(2*span)
        const sz=(water.heightAt(x,z+span,t)-water.heightAt(x,z-span,t))/(2*span)
        // The small supporting patch deforms vertically with the local
        // water tangent. No projection over the edge of a reflected bank.
        array[k+1]=array[k]*sx+array[k+2]*sz
        array[k+9]=array[k+8]*sx+array[k+10]*sz
        array[k+13]=base-.0015*array[k+5]
      }
      mesh.instanceMatrix.needsUpdate=true
    }
  }
}
