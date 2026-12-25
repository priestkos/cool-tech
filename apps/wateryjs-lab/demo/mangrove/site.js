import {
  Color, DirectionalLight, Euler, Float32BufferAttribute, FogExp2, HemisphereLight, InstancedMesh, Matrix4,
  Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector2, Vector3, DoubleSide
} from 'three'
import { currentMap, sampleCurrent, shoreField, stoneCurrent, stoneHead, createThicket, createWaterWeather } from '../../src/index.js'
import { mineral } from '../mineral.js'
import { horizon } from '../horizon.js'
import { random, ridge, smooth, turn } from '../seed.js'
import { createTree, leafGeometry, waterline, woodGeometry } from './trees.js'

// Open water lies towards -X. The waves run with +X into the belt, the
// flood tide crosses it at an angle. Metres, gauge at zero.
export const area={minX:-3.4,maxX:4.8,minZ:-3.9,maxZ:3.5}
const tide=[.31,.11]
const stand=[[.15,.35],[1.35,-1.25],[1.75,1.75],[.05,-2.75],[3.15,.25],[3.3,-2.5]]
const fringe=[[4.9,1.9],[5.2,-1.1],[1.7,-4.6],[3.7,-4.7],[-.1,-5.6],[5.8,-3.4],[6.8,.5],[1.2,-7.2],[3.2,-6.9],[5.6,-6.2],
  [-.9,-8.2],[7.6,-2.2],[1.9,-9.6],[4.4,-9.1],[7.3,-5.1],[.1,-11.4],[6.7,-8.2],[8.6,1.9],[6.5,3.8],[4.6,4.7],[3.1,5.6],[-1.4,-13.6],[2.9,-12.8],[8.9,-8.6]]

export function bed(x,z){
  const shelf=-.66+.4*smooth(-4.6,1.2,x+.5*Math.sin(z*.55))+.12*smooth(2,7,x)
  let mound=0
  for(const [a,b] of stand)mound+=.07*Math.exp(-((x-a)**2+(z-b)**2)/.5)
  return shelf+mound+.085*(ridge(x*1.1+4,z*1.1)-.5)+.022*(ridge(x*5,z*5)-.5)
}

// Gaps in the canopy. The leaves are far more open than a wood's.
export function dapple(x,z){
  const shade=smooth(-1.3,.7,x+.4*Math.sin(1.7*z))
  return 1-shade*(1-smooth(.4,.6,ridge(x*1.5+7,z*1.5)+.35*(ridge(x*6,z*6)-.5)))*.86
}

function mud(material){
  const g=new PlaneGeometry(60,60,200,200).rotateX(-Math.PI/2),{position,uv}=g.attributes,tint=[]
  for(let i=0;i<position.count;i++){
    // A fine middle and a coarse rim from one grid.
    const u=position.getX(i)/30,v=position.getZ(i)/30
    const x=30*(.17*u+.83*u*u*u),z=30*(.17*v+.83*v*v*v)
    position.setXYZ(i,x,bed(x,z),z)
    uv.setXY(i,x/1.1,z/1.1)
    const spots=ridge(x*3.1,z*3.1),litter=smooth(.6,.74,ridge(x*11,z*9+3))
    const l=(.5+.55*spots)*(1-.35*litter)
    tint.push(l*.4,l*.335,l*.235)
  }
  g.computeVertexNormals()
  g.setAttribute('color',new Float32BufferAttribute(tint,3))
  const mesh=new Mesh(g,material)
  mesh.receiveShadow=true
  return mesh
}

function foliage(trees,seed,material,{each,size}){
  const rand=random(seed),g=leafGeometry(),total=trees.length*each
  const mesh=new InstancedMesh(g,material,total),m=new Matrix4(),p=new Vector3(),q=new Quaternion(),e=new Euler(),s=new Vector3(),c=new Color()
  let k=0
  for(const tree of trees){
    // Leaves sit in rosettes at the ends of the twigs.
    const rosettes=Array.from({length:Math.ceil(each/9)},()=>{
      const tip=tree.tips[Math.floor(rand()*tree.tips.length)],a=rand()*turn,r=.46*Math.sqrt(rand())
      return [tip.x+r*Math.cos(a),tip.y+.95*(rand()-.4),tip.z+r*Math.sin(a),rand()]
    })
    for(let i=0;i<each;i++,k++){
      const [x,y,z,tone]=rosettes[Math.floor(i/9)],a=(i%9)*2.4+tone*9,l=size*(.75+.5*rand())
      p.set(x+Math.cos(a)*l*.5,y+.05*rand(),z-Math.sin(a)*l*.5)
      mesh.setMatrixAt(k,m.compose(p,q.setFromEuler(e.set(1.1*(rand()-.5),a,.15+.95*rand(),'YXZ')),s.setScalar(l)))
      const v=.55+.75*rand(),old=rand()<.035
      mesh.setColorAt(k,old?c.setRGB(.42*v,.31*v,.045):c.setRGB((.085+.06*tone)*v,(.19+.06*tone)*v,.038*v))
    }
  }
  return mesh
}

export function createSite(scene,seed){
  const {map,sky}=horizon(scene,'open',1)
  // Bits of bright sky between dark trunks read as foam. The reflected
  // camera hangs below the water and sees a darker, cooler dome.
  sky.onBeforeRender=(r,s,camera)=>camera.matrixWorld.elements[13]<0?sky.material.color.setRGB(.3,.41,.475):sky.material.color.setRGB(.50,.68,.78)
  const sun=[-.49,.64,-.59]
  const lamp=new DirectionalLight(0xffdc9a,6.2)
  lamp.position.fromArray(sun).multiplyScalar(14).add(new Vector3(1,0,-1))
  lamp.target.position.set(1,0,-1)
  lamp.castShadow=true
  Object.assign(lamp.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.5,far:30})
  lamp.shadow.mapSize.set(3072,3072)
  lamp.shadow.normalBias=.011
  // Nothing that casts a shadow ever moves.
  lamp.shadow.autoUpdate=false
  lamp.shadow.needsUpdate=true
  scene.fog=new FogExp2(0x8fb59c,.024)
  scene.add(lamp,lamp.target,new HemisphereLight(0xb4dcf4,0x6c7442,1.2))
  const grain=mineral(false,true)
  const ground=new MeshStandardMaterial({...grain,vertexColors:true,roughness:.93,normalScale:new Vector2(.35,.35)})
  const bark=new MeshStandardMaterial({...grain,vertexColors:true,roughness:.84,normalScale:new Vector2(.22,.22)})
  const leaf=new MeshStandardMaterial({color:0xffffff,roughness:.46,side:DoubleSide})
  const trees=stand.map(([x,z],i)=>createTree({x,z,bed,seed:seed+31*i}))
  const far=fringe.map(([x,z],i)=>createTree({x,z,bed,seed:seed+977+17*i,near:false,height:3.3+.5*(i%3)}))
  const wood=new Mesh(woodGeometry(trees,11),bark),back=new Mesh(woodGeometry(far,5),bark)
  wood.castShadow=wood.receiveShadow=back.receiveShadow=true
  // A closed green wall ends the view inland.
  const rand=random(seed+9),hedge=Array.from({length:34},(_,i)=>{
    const f=i/33,x=f<.62?-2.5+20*f:10.5+rand(),z=f<.62?-15.5+2*rand():-15+25*(f-.62)/.38
    return {tips:Array.from({length:26},()=>new Vector3(x+1.3*(rand()-.5),.2+5.4*rand(),z+1.3*(rand()-.5)))}
  })
  const bush=foliage(hedge,seed+8,leaf,{each:500,size:.62})
  const crown=foliage(trees,seed+5,leaf,{each:1080,size:.14}),wall=foliage(far,seed+6,leaf,{each:500,size:.32})
  crown.castShadow=crown.receiveShadow=wall.receiveShadow=true
  scene.add(mud(ground),wood,back,crown,wall,bush)

  const sections=waterline([...trees,...far])
  const inside=sections.filter(s=>s.x>area.minX&&s.x<area.maxX&&s.z>area.minZ&&s.z<area.maxZ)
  const wide={minX:-9,maxX:11,minZ:-12,maxZ:8}
  const thicket=createThicket({...wide,columns:96,rows:96,stems:sections,current:tide,waves:[1,0],drag:1.5,loss:1.7})
  const v={}
  const base=currentMap({...area,width:206,height:186,range:.8,sample(x,z,out){
    thicket.velocity(x,z,v)
    out.x=v.x;out.z=v.z
    out.depth=Math.max(0,-bed(x,z))
    // This map also scales the glint. Full sun on smooth water between the
    // roots is a white blot, so the surface keeps only a share of it.
    out.sun=.08*dapple(x,z)
  }})
  // One centimetre per cell: a root needs two cells in its radius.
  const bank=shoreField({...area,width:760,height:686,bed,obstacles:inside,velocity:(x,z,o)=>sampleCurrent(base,x,z,o)})
  const field=stoneCurrent({field:base,bank,obstacles:inside,shedding:true,head:0})
  // v²/2g at a root is a few millimetres on a few centimetres. Wider circles
  // and a larger gain turn it into a shoulder one can see from a boat.
  field.head=stoneHead({field:base,bank,obstacles:inside.map(({s,y,radius})=>({s,y,radius:2.5*radius+.015})),strength:1})
  field.head.peak*=2.8;field.head.slope*=2.8
  field.head.breath=2
  // Shelter acts on the energy, so the transmission enters squared.
  const weather=createWaterWeather({...wide,width:64,height:64,seed,depthAt:(x,z)=>-bed(x,z),
    roof:(x,z)=>1-thicket.transmission(x,z)**2,source:()=>breeze})
  return {wood,sun,field,bank,weather,thicket,sections:inside,
    dispose(){
      weather.dispose()
      lamp.shadow.dispose()
      for(const o of scene.children)if(o.isMesh){o.geometry.dispose();if(o.isInstancedMesh)o.dispose()}
      for(const o of [ground,bark,leaf,sky.material,map,...Object.values(grain)])o.dispose()
    }}
}
const breeze={wind:1.4,windX:1,windZ:.12,gust:.2,rain:0}
