import { BufferGeometry, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, FogExp2, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector2 } from 'three'
import { createBreaker, currentMap, createCoastalForcing, createOceanSpectrum } from '../src/index.js'
import { fbm, noise } from '../src/swash/beach.js'
import { grainTextures } from './swash/scenery.js'
import { horizon } from './horizon.js'
import { random, smooth, turn } from './seed.js'

// Low dunes behind the beach, well above the reach of the water.
const dunes=(seed,x,z)=>z>5 ? smooth(5,12,z)*(1.7*fbm(seed+11,x*.085,z*.13,3)+.35*fbm(seed+12,x*.4,z*.5,3)-.62) : 0

// Sparse dry tufts on the dunes: one mesh of bent, tapering blades.
function beachGrass(seed,ground){
  const rand=random(seed^0x6ab7),position=[],colour=[],index=[],tone=new Color()
  for(let n=0;n<2600;n++){
    const x=(rand()-.5)*110,z=6+9.5*rand(),thick=smooth(.5,.72,fbm(seed+17,x*.16,z*.3,3))
    if(rand()>thick)continue
    const y=ground(x,z),size=.2+.32*rand(),lean=rand()*turn
    for(let b=0;b<12;b++){
      const a=rand()*turn,h=size*(.55+.6*rand()),w=.015+.008*rand(),out=h*(.2+.75*rand())
      const px=x+.22*(rand()-.5),pz=z+.22*(rand()-.5),dx=Math.cos(a)*out+.12*h*Math.cos(lean),dz=Math.sin(a)*out+.12*h*Math.sin(lean)
      tone.setHSL(.088+.02*rand(),.26+.1*rand(),.31+.1*rand())
      const k=position.length/3,ox=-Math.sin(a)*w,oz=Math.cos(a)*w
      position.push(px-ox,y-.02,pz-oz, px+ox,y-.02,pz+oz, px+.35*dx-ox*.8,y+.6*h,pz+.35*dz-oz*.8, px+.35*dx+ox*.8,y+.6*h,pz+.35*dz+oz*.8, px+dx,y+h,pz+dz)
      for(let v=0;v<5;v++){
        const s=v<2?.55:v<4?.9:1.1
        colour.push(tone.r*s,tone.g*s,tone.b*s)
      }
      index.push(k,k+1,k+2, k+2,k+1,k+3, k+2,k+3,k+4)
    }
  }
  const g=new BufferGeometry().setIndex(index)
  for(const [name,data] of [['position',position],['color',colour]])g.setAttribute(name,new Float32BufferAttribute(data,3))
  // Unlit: a blade facing away would turn black at this size. The blades
  // are wider than real ones, or they break into specks at the crest.
  return new Mesh(g,new MeshBasicMaterial({vertexColors:true,side:DoubleSide}))
}

// An intentionally bare test beach, with no imported scenery or surf VFX.
export function shore(scene,seed) {
  const {map}=horizon(scene,'open',.82)
  scene.fog=new FogExp2(0x9fcfe2,.018)
  const sun=[-.47,.53,-.7]
  const light=new DirectionalLight(0xffe3b8,2.9)
  light.position.fromArray(sun).multiplyScalar(15)
  scene.add(light,new HemisphereLight(0x9fd4ff,0xe0b184,1.05))
  const bed=(x,z)=>.16*z-.013+.022*Math.sin(x*1.83+z*.83)+.013*Math.sin(4.3*z-x)+dunes(seed,x,z)
  const ground=new PlaneGeometry(190,122,288,256).rotateX(-Math.PI/2)
  const {position,uv}=ground.attributes,tint=new Float32Array(3*position.count)
  for(let i=0;i<position.count;i++){
    // Keep bed sampling finer than the hydrodynamic cells in the wet/dry
    // band. Larger triangles there would cut through the millimetre film.
    const u=position.getX(i)/95,v=position.getZ(i)/61
    const x=8.2*u+86.8*u**13,z=-1.38+5.9*v+(v<0?98:12)*v**15
    position.setXYZ(i,x,bed(x,z),z)
    uv.setXY(i,x/.55,z/.55)
    // Warm sand in broad, quiet patches, streaked along the shore.
    const s=(.95+.36*fbm(seed+3,x*.35,z*.35,3))*(.86+.28*fbm(seed+5,x*1.1,z*3.2,3)),pale=smooth(3,9,z),fleck=noise(seed+7,x*.9,z*.9)
    tint.set([(.69+.05*pale)*s,(.535+.05*pale+.012*fleck)*s,(.385+.055*pale+.02*fleck)*s],3*i)
  }
  ground.setAttribute('color',new Float32BufferAttribute(tint,3))
  ground.computeVertexNormals()
  // The grain of the beach study, so both shores are of the same sand.
  const soil=new MeshStandardMaterial({...grainTextures(seed),vertexColors:true,normalScale:new Vector2(.4,.4),roughness:.92})
  scene.add(new Mesh(ground,soil),beachGrass(seed,bed))
  const spectrum=createOceanSpectrum({seed,n:64,depth:4,lengths:[96,14,2.4],
    swell:{heading:[-.37,1],height:1.04,period:5.5,spread:18},
    wind:{heading:[.73,1],height:.52,period:3.74}})
  const forcing=createCoastalForcing({spectrum,boundaryZ:-24,period:4.8,referenceHeight:1.68})
  const backend=new URLSearchParams(location.search).get('solver')??'auto'
  const sheet=createBreaker({seed,bed,columns:210,rows:232,runout:{backend,rate:120},forcing,impactTime:3.33,cacheLaunch:true})
  const field=currentMap({minX:-9,maxX:9,minZ:-10,maxZ:2,width:192,height:128,
    sample(x,z,v){
      v.z=-.49*Math.exp(-.6*z*z)
      v.depth=-bed(x,z)
    }})
  // The splash layer throws all airborne water; no loose specks on top.
  return {bed,seed,emitters:[],track:sheet.spray,settings:{
    bank:null,sheet,sheetOnly:true,field,environment:map,environmentIntensity:.82,level:0,sun,horizon:[.36,.62,.82],sunlight:[1,.88,.68],
    tint:[.005,.125,.14],wind:.26,waves:.6,flow:1,density:.86,caustics:.46,haze:.004,rain:0,intensity:1.13,
    wetSand:true
  }}
}

export function surfStudy(scene,water,{site,spray}){
  const {sheet}=site.settings
  const params=new URLSearchParams(location.search)
  const study=params.get('study')
  if(params.get('foam')==='0')sheet.foam=0
  const views={
    front:[-.69,.85,.85,.19,.31,-3.19], tube:[-2.84,.39,-2.36,.62,.31,-2.74],
    curl:[-2.14,.42,-1.22,.21,.34,-2.92], low:[-.25,.25,-.28,.6,.22,-3.14],
    foam:[-1.11,1.08,1.98,.11,.075,-.13], aerial:[.13,3.54,.06,.02,.074,-1.28],
    crash:[-1.77,.63,-.44,.22,.21,-2.3], submerged:[.1,-.143,-2.1,.38,.27,-3.53]
  }
  // Follow the air pocket of the reference breaker. A planar mirror at
  // mean sea level sees dry ground through the curling face here.
  const clip=study==='barrel' && params.get('view')==='ride'
    ? {start:2.625,end:2.93675,speed:.16} : null
  if(clip)water.set({reflections:false})
  return {clip,shot:name=>views[name]??(study==='barrel'?views.curl:views.crash),
    pose(name,t,camera,target){
      if(!clip||name!=='ride')return false
      const f=Math.max(0,Math.min(clip.end-clip.start,t-clip.start))/.3625
      const e=f*f*(3-2*f)
      // The lip sinks into the trough as it lands. Duck back under the roof.
      const q=Math.max(0,Math.min(1,(f-.45)/.42)), duck=q*q*(3-2*q)
      const x=-1.24+1.35*f, y=.216+.03*e-.05*duck, z=-3.527+1.408*f+.358*f*f-.16*duck
      camera.position.set(x,y,z)
      camera.fov=camera.aspect<.86?84:66
      camera.updateProjectionMatrix()
      target.set(x+1,y+.099-.05*e,z+.497-.22*e)
      camera.lookAt(target)
      return true
    },
    async proof(){
      const {height,foam,turnback,hitEnergy}=sheet.stats
      const landward=await sheet.runout.measureReach()
      return {study,value:study==='barrel'?turnback:landward,unit:'m',height,foam,turnback,hitEnergy,landward,
        backend:sheet.runout.backend,particles:spray.object.count}
    },dispose(){}}
}
