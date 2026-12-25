import {
  BufferGeometry, ClampToEdgeWrapping, DoubleSide, Float32BufferAttribute
} from 'three'
import { batchRigid } from './batch.js'
import { createFire, palettes } from './fire.js'
import { clamp, choice, number, periodic, smooth, TAU, vector } from './math.js'
import { metal, pixels, stipple, workshop, prepareMetal } from './workshop.js'

const sources=Object.freeze({
  afterburner:{radius:.514,length:2.27,throat:.161},
  methalox:{radius:.411,length:2.26,throat:.139},
  vacuum:{radius:.787,length:3.37,throat:.176},
  hall:{radius:.239,length:.55,throat:.08}
})
export const thrusterNames=Object.freeze(Object.keys(sources))

const xyz=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r]
function ringBolts(kit,parent,m,y,r,count,size){
  for(let i=0;i<count;i++){
    const [x,,z]=xyz(i*TAU/count,r,y)
    kit.cylinder(parent,m,x,y,z,size,size,1.35*size,6)
  }
}
function surfaces(kit){
  return {
    black:metal(kit,0x1d212b,.57,.67,.00034),
    steel:metal(kit,0xb7bac3,.32,.82,.00027),
    nickel:metal(kit,0x72695f,.42,.76,.00031),
    blued:metal(kit,0x5c536b,.39,.87,.00025),
    copper:metal(kit,0xc37840,.38,.77,.00038),
    titanium:metal(kit,0x706f79,.36,.78,.00026),
    ceramic:kit.surface(0xe4d8c8,.53,.26,{bumpMap:stipple(kit),bumpScale:.00012}),
    liner:kit.surface(0x36222b,.61,.45,{side:DoubleSide,emissive:0xff3605,bumpMap:stipple(kit),bumpScale:.0006}),
    hot:kit.surface(0x312c3e,.27,.25,{emissive:0xb886ff})
  }
}

// Plated, overlapping segments with a central crease. A single sector
// spans the actuator hinge and the lip, with its own inner return.
function feather(kit,parent,m,angle,arc,profile) {
  const pos=[],uv=[],ix=[]
  for(let i=0;i<profile.length;i++)for(let j=0;j<=4;j++){
    const a=angle+(j/4-.5)*arc
    const [r,y]=profile[i],rib=1-.017*Math.abs(j-2)
    pos.push(...xyz(a,r*rib,y));uv.push(j/4,i/(profile.length-1))
    if(i>0&&j>0){
      const k=i*5+j
      ix.push(k-6,k-1,k,k-6,k,k-5)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  return kit.mesh(parent,geo,m)
}

// At a glancing view most of the opening is metal. Keep the brightest
// region at the throat, with a much darker, ribbed return at the lip.
function flameHolder(kit,hot,turbine){
  const n=periodic(64,kit.seed+1227)
  const detail=pixels(192,(u,v,c)=>{
    const x=u*2-1,y=v*2-1,r=Math.hypot(x,y),a=Math.atan2(y,x)
    const grain=.44+.45*n(13*x,13*y)+.19*n(49*x,49*y)
    const rings=.49+.51*Math.cos((r-.167)*34)
    const fuel=.84+.16*Math.cos(18*a+2.3*r)
    const heat=turbine?(.119+.514*rings**2)*grain*fuel*smooth(.074,.36,r)*(1-smooth(.76,1,r)):
      (.39+.61*(1-smooth(.29,1,r)))*grain
    c[0]=255*heat;c[1]=248*heat**1.03;c[2]=197*heat**1.21
  })
  hot.emissiveMap=kit.map(detail,192,192)
  hot.emissiveMap.wrapS=hot.emissiveMap.wrapT=ClampToEdgeWrapping
}

function turbine(kit,root,m) {
  flameHolder(kit,m.hot,true)
  kit.lathe(root,m.titanium,[[0,-2.27],[.626,-2.27],[.697,-2.18],[.728,-1.84],[.704,-1.15],[.699,-.77],[.636,-.67],[0,-.67]],0,0,0,96)
  kit.lathe(root,m.black,[[.687,-2.24],[.735,-2.22],[.743,-2.03],[.731,-1.992],[.695,-1.99]],0,0,0,80)
  for(const [y,r,s] of [[-2.22,.74,.018],[-2.13,.748,.012],[-1.85,.735,.012],[-1.31,.721,.021],[-1.23,.721,.021],[-.85,.706,.031],[-.69,.67,.053]])kit.ring(root,m.steel,0,y,0,r,s,80)
  for(let i=0;i<24;i++){
    const a=TAU*i/24
    kit.rod(root,m.nickel,xyz(a,.737,-2.0),xyz(a,.731,-1.36),.013,.014,7)
    kit.rod(root,m.black,xyz(a+.04,.722,-1.17),xyz(a+.04,.714,-.889),.026,.028,8)
    if(i%2===0)kit.tube(root,m.copper,[xyz(a,.706,-1.95),xyz(a,.768,-1.69),xyz(a+.096,.755,-1.43),xyz(a+.14,.718,-1.2)],.012,18,6)
  }
  kit.cylinder(root,m.liner,0,-.324,0,.51,.595,.64,72,true)
  kit.cylinder(root,m.hot,0,-.594,0,.57,.572,.018,72)
  for(let i=0;i<18;i++){
    const a=TAU*i/18
    feather(kit,root,m.black,a+TAU/36,.353,[[.651,-.733],[.58,-.35],[.537,.006],[.495,.002],[.592,-.68]])
    feather(kit,root,i%3?m.nickel:m.blued,a,.316,[[.692,-.725],[.633,-.464],[.59,-.342],[.553,.014],[.52,.017],[.57,-.314],[.612,-.64]])
    feather(kit,root,m.steel,a,.224,[[.708,-.68],[.647,-.475],[.599,-.357]])
    kit.rod(root,m.titanium,xyz(a,.73,-.84),xyz(a,.642,-.478),.027,.023,9)
    kit.rod(root,m.steel,xyz(a,.67,-.524),xyz(a,.602,-.279),.013,.015,8)
    kit.sphere(root,m.black,...xyz(a,.635,-.44),.029,.029,.029,10)
    kit.rod(root,m.blued,xyz(a,.472,-.56),xyz(a,.279,-.56),.012,.013,6)
  }
  for(const r of [.22,.412,.523])kit.ring(root,m.liner,0,-.503,0,r,.0088)
  ringBolts(kit,root,m.steel,-.687,.709,36,.011)
}

function rocket(kit,root,m,vac) {
  const {radius:r,length:L,throat}=sources[vac?'vacuum':'methalox']
  flameHolder(kit,m.hot,false)
  const height=vac?2.16:1.04
  const bellRadius=t=>throat+(r-throat)*(.08*t+.92*Math.pow(t,.721))
  const profile=[]
  for(let i=0;i<=28;i++)profile.push([bellRadius(i/28),-height*(1-i/28)])
  profile.push([r+.026,.002],[r+.033,-.027])
  for(let i=27;i>=0;i--)profile.push([bellRadius(i/28)+.025,-height*(1-i/28)])
  kit.lathe(root,vac?m.titanium:m.blued,profile,0,0,0,96)
  const grain=periodic(64,kit.seed+761)
  const glow=pixels(256,(u,v,c)=>{
    const ribs=.69+.13*Math.cos(64*TAU*u)+.05*Math.cos(16*TAU*v)+.25*grain(u*64,v*2.7)
    const onset=.14*grain(u*16,v*4.13)-.07
    const hot=ribs*(.019+.81*(1-smooth(.038,.797,v+onset))**2.49)
    const skin=.12*(1-smooth(.71,1,v))*ribs
    if(vac){c[0]=222*hot+64*skin;c[1]=174*hot*hot;c[2]=97*hot**3}
    else {c[0]=238*hot+22*skin;c[1]=183*hot+61*skin;c[2]=218*hot+204*skin}
  })
  m.liner.emissiveMap=kit.map(glow,256,256)
  m.liner.emissiveMap.wrapT=ClampToEdgeWrapping
  const wall=[]
  for(let i=0;i<=26;i++)wall.push([bellRadius(i/26)-.002,-height*(1-i/26)-.001])
  kit.lathe(root,m.liner,wall,0,0,0,96)
  for(let j=0;j<(vac?21:8);j++){
    const t=(j+.41)/(vac?21:8)
    kit.ring(root,j%4?m.nickel:m.steel,0,-height*(1-t),0,bellRadius(t)+.028,j%4?.005:.009,80)
  }
  kit.ring(root,m.copper,0,-.016,0,r+.017,.019,88)
  kit.ring(root,m.steel,0,-.05,0,r+.029,.012,88)
  kit.cylinder(root,m.hot,0,-height+.008,0,throat,throat,.022,64)
  for(let j=0;j<20;j++){
    const a=TAU*j/20
    const conduit=[]
    for(let i=0;i<10;i++)conduit.push(xyz(a+.133*i/9,bellRadius(i/9)+.031,-height*(1-i/9)-.046))
    kit.tube(root,j%2?m.copper:m.steel,conduit,vac?.008:.006,20,6)
  }
  kit.lathe(root,m.nickel,[[0,-L],[.29,-L],[.324,-L+.078],[.318,-height-.66],[.249,-height-.59],[.234,-height-.259],
    [throat+.027,-height-.093],[throat+.025,-height+.02]],0,0,0,56)
  for(let i=0;i<8;i++){
    const y=-height-.26-i*.047
    kit.ring(root,i===0||i===7?m.steel:m.copper,0,y,0,.241,.016,56)
  }
  for(const y of [-L+.016,-L+.088,-height-.651])kit.ring(root,m.steel,0,y,0,.329,.021,60)
  ringBolts(kit,root,m.nickel,-height-.627,.323,18,.018)
  for(let i=0;i<6;i++) {
    const a=i/6*TAU
    kit.tube(root,i%2?m.steel:m.blued,[xyz(a,.287,-L+.093),xyz(a,.428,-L+.182),
      xyz(a+.07,.405,-height-.36),xyz(a+.23,.311,-height-.171),xyz(a+.26,.216,-height-.092)],.036,24,10)
    kit.tube(root,m.copper,[xyz(a+.23,.3,-L+.094),xyz(a+.429,.362,-L+.183),xyz(a+.62,.356,-height-.686),
      xyz(a+.73,.207,-height-.56)],.013,22,6)
    if(i%2===0) {
      kit.rod(root,m.black,xyz(a,.414,-height-.611),xyz(a,.417,-height-.223),.066,.062,12)
      kit.rod(root,m.steel,xyz(a,.417,-height-.261),xyz(a,bellRadius(.23)+.042,-height*.77),.022,.022,10)
      kit.sphere(root,m.nickel,...xyz(a,.415,-height-.628),.09,.09,.09,14)
    }
  }
}

function hall(kit,root,m){
  kit.cylinder(root,m.black,0,-.279,0,.328,.307,.536,64)
  kit.cylinder(root,m.titanium,0,-.214,0,.349,.341,.29,72)
  for(const [r,y,t] of [[.33,-.504,.014],[.353,-.355,.015],[.352,-.29,.009],[.343,-.193,.016],[.356,-.078,.017]])kit.ring(root,m.steel,0,y,0,r,t,80)
  for(let i=0;i<24;i++){
    const a=TAU*i/24
    const fin=kit.box(root,m.nickel,...xyz(a,.347,-.228),.042,.228,.009)
    fin.rotation.y=-a
    if(i%3===0)kit.tube(root,m.copper,[xyz(a,.283,-.541),xyz(a,.35,-.487),xyz(a+.21,.361,-.422),
      xyz(a+.27,.341,-.318)],.0072,15,7)
  }
  kit.lathe(root,m.ceramic,[[.27,-.071],[.34,-.07],[.339,-.036],[.311,.003],[.268,0],[.263,-.05]],0,0,0,80)
  kit.cylinder(root,m.hot,0,-.022,0,.265,.27,.023,80)
  kit.ring(root,m.hot,0,-.004,0,.237,.013,96)
  kit.ring(root,m.ceramic,0,.003,0,.264,.0061,96)
  kit.cylinder(root,m.black,0,-.004,0,.198,.204,.059,80)
  kit.ring(root,m.ceramic,0,.021,0,.197,.009,80)
  kit.ring(root,m.steel,0,.025,0,.129,.006,72)
  kit.cylinder(root,m.nickel,0,.033,0,.054,.072,.022,32)
  ringBolts(kit,root,m.black,.004,.306,18,.008)
  kit.rod(root,m.steel,[-.333,-.212,.084],[-.374,.029,.084],.02,.024,16)
  kit.rod(root,m.ceramic,[-.374,.029,.084],[-.313,.064,.084],.017,.014,16)
  kit.sphere(root,m.steel,-.309,.065,.084,.013)
  kit.cylinder(root,m.hot,0,.048,0,.021,.027,.016,42)
}

/**
 * The local +Y axis points along the exhaust. Optional hardware sits in
 * negative Y. Angles are in radians about the two neutral-frame axes.
 * Pressure is an artistic 0..1 atmosphere envelope for the shock pattern.
 */
export async function createThruster({
  renderer,preset='afterburner',seed=6138,quality='balanced',hardware=true,
  throttle=1,gimbal=[0,0],pressure, ...options
}={}) {
  choice(preset,sources,'thruster')
  vector(gimbal,2,'gimbal')
  throttle=number(options.intensity??throttle,'throttle',0,1.35)
  const {length,radius}=sources[preset]
  const kit=workshop(seed), object=kit.object
  object.name='FireyJS • '+preset
  const pivot=kit.group(object,0,-length*.91,0), nozzle=kit.group(pivot,0,length*.91,0)
  let m,fire,disposed=false
  try {
    if(hardware) {
      await prepareMetal(kit)
      m=surfaces(kit)
      if(preset==='afterburner')turbine(kit,nozzle,m)
      else if(preset==='hall')hall(kit,nozzle,m)
      else rocket(kit,nozzle,m,preset==='vacuum')
      batchRigid(kit,nozzle)
    }
    fire=await createFire({renderer,preset,seed,quality,pressure,intensity:throttle,...options})
  } catch(e) {kit.dispose();throw e}
  nozzle.add(fire.object)
  const coal=m?.liner.emissive.clone().setHex(0xf8390f)
  const state={time:0,power:0,lit:true,angleX:0,angleZ:0}
  function set(changes){
    const axis=changes.gimbal
    if(axis)vector(axis,2,'gimbal')
    const power=number(changes.throttle??changes.intensity??throttle,'throttle',0,1.35)
    fire.set({...changes,intensity:power})
    throttle=power
    if(axis) {
      state.angleX=clamp(axis[0],-.39,.39)
      state.angleZ=clamp(axis[1],-.39,.39)
      pivot.rotation.set(state.angleX,0,state.angleZ,'ZXY')
    }
  }
  set({gimbal,throttle})
  function update(seconds){
    if(disposed)return state
    const plume=fire.update(seconds)
    state.time=seconds;state.lit=plume.lit;state.power=plume.power
    const glow=plume.power*plume.radiance
    if(m){
      const rgb=preset==='methalox'?plume.palette.core:plume.palette.body
      m.hot.emissive.setRGB(rgb[0],rgb[1],rgb[2])
      m.hot.emissiveIntensity=glow*(preset==='hall'?1.24:preset==='afterburner'?.979:1.62)
      const cooling=plume.linerHeat
      m.liner.emissiveIntensity=glow*(preset==='vacuum'?1.23:preset==='afterburner'?.245:1.56)+cooling*.31
      m.liner.emissive.setHex(preset==='afterburner'?0xff9858:preset==='methalox'?0xe0edff:0xffae6c)
      m.liner.emissive.lerp(coal,smooth(.0,.348,plume.cutAge??0))
    }
    if(fire.light) {
      fire.light.position.set(0,.87*radius,0)
      fire.light.distance=radius*8.6
      fire.light.intensity=glow*radius*radius*(preset==='hall'?1.1:9.25)
    }
    return state
  }
  function dispose() {
    if(disposed)return
    disposed=true;fire.dispose();kit.dispose()
  }
  update(0)
  return {object,nozzle,fire,preset,state,set,update,dispose,
    reset(){fire.reset();return update(0)},
    ignite(){fire.ignite();state.lit=true},extinguish(){fire.extinguish();state.lit=false},
    get needsFrame(){return !disposed&&fire.needsFrame}}
}
