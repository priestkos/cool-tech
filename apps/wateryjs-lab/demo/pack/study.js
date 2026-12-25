// Pack ice: swell rolls in under the edge, leads freeze over, the sheet closes
// and the thaw breaks it up again. One clock drives sea, drift and season.
import * as T from 'three'
import {createOpenSea,skyRadiance} from '../../src/offshore/index.js'
import {createPackIce} from '../../src/ice/index.js'
import {displayed} from '../grade.js'

const ease=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)}
const LENGTH=48
// Loose floes, frost, one sheet, thaw, drained ponds and loose floes again.
export const season=t=>{
  const s=t%LENGTH
  return {freeze:ease(3,18,s)*(1-ease(23,39,s)),melt:ease(23,33,s)*(1-ease(40,LENGTH,s))}
}
// eye x, height, z, heading, pitch, lens
const shots={
  edge:[0,2.2,0,.30,-.14,44],
  leads:[-6,40,-22,-.12,-.64,44],
  below:[4,-5,-34,.45,.34,70]
}
export async function build({r,scene,camera,params,seed,inputs}){
  const gpu=!!r.isWebGPURenderer
  const optics={calm:1,horizon:[.70,.27,.43,4.6],zenith:[.045,.11,.44,.85],sunlight:[1,.47,.17],
    sun:[-.52,.112,-.84],intensity:1.9,fog:.0005,volume:[.003,.056,.122],density:.42}
  const swell={height:1.5,period:8.2,heading:[-.35,-1],spread:20}
  const water=await createOpenSea({renderer:r,seed,ice:true,physicsGrid:64,n:params.has('n')?Number(params.get('n')):undefined,optics,
    backend:params.get('fft')||'auto',
    spectrum:{swell,wind:{height:.62,period:4.1,heading:[.5,-1]}}})
  const pack=await createPackIce({renderer:r,sea:water,seed,swell,position:[0,-90],extent:[300,240],
    material:params.has('plain')?new T.MeshPhysicalMaterial({color:0xe4eef6,roughness:.62}):undefined})
  scene.add(water.object,pack.object)
  if(params.has('dry'))water.mesh.visible=false
  const aim=new T.Vector3(...optics.sun).normalize()
  const sun=new T.DirectionalLight(new T.Color(1,.55,.25),17)
  sun.castShadow=true
  sun.shadow.mapSize.set(4096,4096)
  sun.shadow.bias=-.0004;sun.shadow.normalBias=.06
  const sky=new T.HemisphereLight(new T.Color(.20,.42,1),new T.Color(.04,.32,.46),.72)
  // The blue half of the sky, opposite the sun, models the drifts in shade.
  const back=new T.DirectionalLight(new T.Color(.22,.42,1),2.6)
  back.position.set(.8,.42,.30)
  scene.add(back)
  scene.add(sun,sun.target,sky)
  scene.fog=new T.FogExp2(0xffffff,.0021)
  const haze={horizon:optics.horizon,zenith:optics.zenith,light:[...optics.sunlight,1],sun:aim.toArray()}
  const look=new T.Vector3(),centre=new T.Vector3()
  // Over open water, a few metres off the first floes,
  // with the tallest raised slabs of the rim in the right third.
  const turn=shots.edge[3],from=m=>[m.x+12*Math.sin(turn)-3.6*Math.cos(turn),m.z+12*Math.cos(turn)+3.6*Math.sin(turn)]
  const seat=pack.landmarks.filter(m=>{const d=pack.inside(...from(m));return d<-3&&d>-14&&Math.abs(m.x)<110}).sort((a,b)=>b.height-a.height)[0]
  if(seat)[shots.edge[0],shots.edge[2]]=from(seat)
  else while(pack.inside(shots.edge[0],shots.edge[2])>-11)shots.edge[2]+=.5
  // The sky lights the ice and stands in its ponds.
  const W=64,H=32,pixels=new Float32Array(W*H*4)
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const a=((i+.5)/W-.5)*2*Math.PI,b=((j+.5)/H-.5)*Math.PI
    pixels.set([...skyRadiance([Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)],haze),1],4*(j*W+i))
  }
  const dome=new T.DataTexture(pixels,W,H,T.RGBAFormat,T.FloatType)
  dome.mapping=T.EquirectangularReflectionMapping;dome.minFilter=dome.magFilter=T.LinearFilter;dome.needsUpdate=true
  scene.environment=dome;scene.environmentIntensity=.32
  // Under the widest lead near by, so daylight falls in.
  let best=0
  for(let x=-40;x<=40;x+=4)for(let z=-75;z<=-25;z+=4){
    let open=0
    for(let r=1;r<12&&open===r-1;r++)if([0,1,2,3,4,5,6,7].every(k=>!pack.query(x+r*Math.cos(k*.785),z+r*Math.sin(k*.785),0).covered))open=r
    if(open>best){best=open;shots.below[0]=x;shots.below[2]=z+3}
  }
  let state
  const held=['freeze','melt'].map(k=>params.has(k)?T.MathUtils.clamp(Number(params.get(k))||0,0,1):null)

  function draw(t,dt,view){
    state=season(t)
    if(held[0]!==null)state.freeze=held[0]
    if(held[1]!==null)state.melt=held[1]
    const [x,y,z,h,p,fov]=shots[view]??shots.edge
    const yaw=h+inputs.yaw,pitch=T.MathUtils.clamp(p-inputs.pitch,-1.5,1.5),under=view==='below'
    camera.fov=fov*Math.max(1,Math.min(1.5,1.2/camera.aspect));camera.near=.12;camera.far=3200;camera.updateProjectionMatrix()
    water.advance(t)
    // The low lens rides half of the swell, so a crest never drowns it.
    const lift=view==='edge'?.75*water.probes.ride(x,z,t).y:0
    camera.position.set(x,under?y*inputs.zoom:lift+y*inputs.zoom,z)
    look.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
    camera.lookAt(centre.copy(camera.position).add(look))
    camera.updateMatrixWorld()
    water.update(camera,t)
    pack.update(t,{...state,camera})
    // Shadows follow the lens: fine in the low views, wide from above.
    const high=Math.max(0,camera.position.y),span=view==='leads'?95:62,reach=view==='leads'?high*1.55:span*.72
    const flat=Math.hypot(look.x,look.z)||1,grain=2*span/4096
    centre.set(Math.round((x+look.x/flat*reach)/grain/64)*grain*64,0,Math.round((z+look.z/flat*reach)/grain/64)*grain*64)
    Object.assign(sun.shadow.camera,{left:-span,right:span,top:span*.22+4,bottom:-span*.22-4,near:1,far:400})
    sun.shadow.camera.updateProjectionMatrix()
    sun.target.position.copy(centre);sun.position.copy(centre).addScaledVector(aim,200)
    // Under water distance ends in exactly the colour the sea gives its depths.
    const mu=Math.max(0,(look.x*aim.x+look.z*aim.z)/flat),deep=Math.exp(camera.position.y*.091)*(.65+.79*mu*mu)
    const far=under?optics.volume.map(v=>v*deep):skyRadiance([look.x/flat,0,look.z/flat],haze)
    scene.fog.density=under?.034:.0021
    scene.fog.color.setRGB(...gpu?far:displayed(far,r.toneMappingExposure))
    // The sun cannot shade through metres of ice: no shadow map below.
    sun.shadow.intensity=under?0:1;sun.intensity=under?4:17
    r.toneMappingExposure=under?1.35:1.1
    r.render(scene,camera)
  }
  return {water,draw,hint:'Drag to look around · Scroll for height',
    timeline:{duration:()=>LENGTH,loop:()=>true},
    proof:()=>({study:'pack',value:state.freeze,unit:'freeze',melt:state.melt,...pack.stats}),
    pack,
    dispose(){dome.dispose();scene.environment=null;pack.dispose();water.dispose();sun.shadow.dispose();scene.fog=null}}
}
