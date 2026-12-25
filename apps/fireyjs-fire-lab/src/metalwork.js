import {
  RingGeometry, DoubleSide, ExtrudeGeometry, IcosahedronGeometry, Object3D, PlaneGeometry, PointLight, Shape, Vector3
} from 'three'
import { clamp, choice, number, smooth, TAU, random, periodic } from './math.js'
import { createFire } from './fire.js'
import { batchRigid } from './batch.js'
import { createThermalBody, createThermalStrip, sampleThermalStateColor } from './thermal.js'
import { strikes, strikePeriod, billet, pouringMetal, forgeTable, crucible, grain, eased, foot } from './hot-metal.js'
import { hearth, prepareCarbon } from './charcoal.js'
import { workshop, prepareMetal, metal, stipple, pixels } from './workshop.js'

function brickForge(kit) {
  const base=forgeTable(kit,.631)
  const firebrick=kit.surface(0xc18061,.91,0,{map:grain(kit),bumpMap:stipple(kit),bumpScale:.0033})
  const lining=kit.surface(0x30292b,.94)
  for(const z of [-.361,.361])for(let i=0;i<6;i++)eased(kit,base,firebrick,(i-2.5)*.216,.684,z,.211,.106,.114)
  for(const x of [-.593,.593])for(let i=0;i<3;i++)eased(kit,base,firebrick,x,.684,(i-1)*.201,.114,.106,.196)
  for(let i=0;i<6;i++)for(let j=0;j<3;j++)eased(kit,base,firebrick,(i-2.5)*.216,.788+j*.104,-.36,.211,.1,.11)
  eased(kit,base,lining,0,.634,0,1.083,.022,.613,.006)
  const basket=hearth(kit,base,{y:.631,radius:.393,logs:0})
  basket.object.scale.z=.872
  basket.object.scale.x=1.36
  const pipe=metal(kit,0x535057,.55,.72)
  foot(kit,base,0,.645,0,.91,.517)
  kit.rod(base,pipe,[.639,.719,-.07],[.674,.719,-.07],.082,.082,28)
  kit.rod(base,lining,[.773,.719,-.07],[.827,.719,-.07],.074,.074,28)
  kit.rod(base,pipe,[.65,.719,-.07],[.864,.719,-.07],.069)
  kit.tube(base,pipe,[[.827,.719,-.07],[.986,.693,-.07],[1.046,.463,-.07],[1.062,.159,-.071]],.071,26,16)
  kit.box(base,lining,.998,.074,-.07,.27,.15,.25)
  const work=billet(kit,base,{length:.95,blade:true,width:.081,height:.025})
  work.mesh.position.set(-.248,.747,.092)
  work.mesh.rotation.y=.27
  const n=work.cells
  const strip=createThermalStrip({cells:n})
  function reset(){
    for(let i=0;i<n;i++)strip.heat[i]=.12+.782*smooth(.28,.92,i/n)
  }
  reset()
  const mount=kit.group(base,.054,.709,0)
  return {mount,kind:'forge',moving:[basket.object],strip,reset,
    simulate(time,dt,state){
      for(let i=0;i<n;i++)work.source[i]=state.power*smooth(.24,.81,i/n)
      strip.step(dt,work.source,state.cooling)
    },
    render(time,state){
      basket.update(time,.1+state.power*.74)
      work.write(strip.heat)
      state.heat=strip.heat[n-1]
    }}
}

function anvil(kit,parent) {
  const steel=metal(kit,0x636575,.45,.77),rim=metal(kit,0x909098,.31,.81)
  const base=kit.surface(0xe9a46c,.84,0,{map:grain(kit,'wood'),bumpMap:grain(kit,'wood'),bumpScale:.0018})
  kit.cylinder(parent,base,0,.269,0,.281,.309,.538,22)
  for(const y of [.107,.463])kit.ring(parent,steel,0,y,0,.311-y*.057,.018,28)
  const s=new Shape()
  s.moveTo(-.216,.543)
  s.lineTo(.215,.543);s.lineTo(.204,.61)
  s.bezierCurveTo(.072,.648,.067,.799,.246,.854)
  s.lineTo(.246,.907);s.lineTo(-.239,.907);s.lineTo(-.239,.848)
  s.bezierCurveTo(-.071,.779,-.074,.674,-.201,.611)
  s.closePath()
  const g=new ExtrudeGeometry(s,{depth:.168,bevelSegments:3,bevelThickness:.008,bevelSize:.006,curveSegments:18})
  kit.mesh(parent,g,steel,0,0,-.084)
  eased(kit,parent,rim,0,.914,0,.511,.022,.197)
  eased(kit,parent,steel,-.274,.867,0,.143,.06,.179)
  kit.rod(parent,steel,[.213,.856,0],[.536,.903,0],.075,.006,34)
  for(const x of [-.166,.164])for(const z of [-.108,.108]){
    kit.cylinder(parent,steel,x,.556,z,.026,.026,.041,6)
    kit.box(parent,steel,x,.546,z,.071,.019,.106)
  }
}


function hammerBeat(t,out){
  const n=strikes.length,cycle=Math.floor(t/strikePeriod),local=t-cycle*strikePeriod
  let next=0
  while(next<n&&local+1e-10>=strikes[next][0])next++
  const [stamp,weight,x]=strikes[(next+n-1)%n]
  const [due,force,target]=strikes[next%n]
  const prevTime=stamp+(next?cycle:cycle-1)*strikePeriod
  const nextTime=due+(next===n?cycle+1:cycle)*strikePeriod
  const since=Math.max(0,t-prevTime),period=nextTime-prevTime
  const descent=.129+force*.168
  const lift=smooth(.058,period-descent-.021,since)
  const fall=clamp(1-(nextTime-t)/descent)
  const height=(.081+.346*force)*lift*(1-fall*fall)
  // A damped rebound runs directly into the next lift. Returning to
  // zero here reads as an extra strike with no sound or displaced scale.
  const recoil=(.025+.037*weight)*(1-Math.exp(-since*21.56))
  const kick=recoil*Math.exp(-since*2.39)*(1-lift)
  out.time=prevTime
  out.hits=cycle*n+next
  out.weight=weight
  out.height=height+kick
  out.lean=.973*height+.648*kick
  out.x=x+(target-x)*lift
  out.contact=x
  return out
}

function hammer(kit) {
  const still=kit.group()
  anvil(kit,still)
  const piece=billet(kit,still,{length:.641,width:.073,height:.044})
  const bar=piece.mesh
  bar.position.set(-.103,.947,0)
  const tool=kit.group(kit.object,.021,.971,0)
  tool.name='FireyJS • hammer'
  const dark=metal(kit,0x494848,.48,.76)
  const metalFace=metal(kit,0x9a9ba1,.28,.84)
  const wood=kit.surface(0xffc478,.71,.03,{map:grain(kit,'wood'),bumpMap:stipple(kit),bumpScale:.00071})
  eased(kit,tool,dark,0,.126,0,.137,.157,.137,.018)
  kit.cylinder(tool,dark,0,.045,0,.067,.055,.062,8)
  kit.cylinder(tool,metalFace,0,.012,0,.057,.058,.024,12)
  eased(kit,tool,metalFace,0,.216,0,.117,.037,.113,.011)
  const handle=x=>[x,.132+.029*(x+.061),.081*(x+.061)]
  kit.rod(tool,wood,handle(-.078),handle(.83),.032,.024,24)
  kit.rod(tool,metalFace,handle(.063),handle(.117),.039,.035,16)
  for(let i=0;i<4;i++)kit.rod(tool,dark,handle(.075+i*.009),handle(.078+i*.009),.039,.039,18)
  for(let i=0;i<11;i++)kit.rod(tool,dark,handle(.513+i*.023),handle(.534+i*.023),.029,.028,24)
  kit.rod(tool,metalFace,[0,.131,-.073],[0,.131,.073],.014,.014,12)
  const mount=kit.group(kit.object,.025,.97,0)
  const n=piece.cells
  const strip=createThermalStrip({cells:n,conductivity:1.55})
  // A pair of blackened jaws grips the cooler end of the bar. Keep
  // the working length clear of the anvil and of the swinging handle.
  for(const sign of [-1,1]){
    const z=sign*.041
    kit.tube(still,dark,[[-.374,.947,z],[-.449,.947,z],[-.522,.947,.009*sign],[-.68,.948,-z],[-1.077,.967,-1.7*z]],.0097,32,8)
    eased(kit,still,metalFace,-.398,.947,.045*sign,.093,.041,.016,.004)
  }
  kit.cylinder(still,metalFace,-.522,.95,0,.018,.018,.041,12)
  batchRigid(kit,tool)
  const beat={}
  let lastHit=-1,shown=-1
  function reset() {
    for(let i=0;i<n;i++)strip.heat[i]=.16+.719*smooth(.19,.62,i/n)
    lastHit=-1
  }
  reset()
  return {mount,kind:'spark',height:.39,moving:[tool,bar],strip,reset,
    simulate(time,dt,state) {
      for(let i=0;i<n;i++)piece.source[i]=.41*state.power*smooth(.2,.62,i/n)
      strip.step(dt,piece.source,.041+state.cooling*.95)
    },
    render(t,state,fire) {
      const impulse=hammerBeat(t,beat)
      const {weight,hits,lean,contact}=impulse
      const squash=.28*(1-Math.exp(-hits*.42))
      if(state.lit && hits!==lastHit){
        lastHit=hits
        if(hits>0)fire.burst(Math.max(0,state.time-(t-impulse.time)),weight)
      }
      const top=.969-squash*.044
      // The end of the handle remains near the grip while the head
      // follows an arc. Its face must be parallel at impact.
      tool.position.set(impulse.x+.668*(1-Math.cos(lean))-.141*Math.sin(lean),
        top+impulse.height,.008*Math.sin(2.42*t)*lean)
      tool.rotation.z=-lean
      mount.position.set(contact,top,0)
      state.strength=weight
      state.contactX=contact
      bar.scale.set(1+.19*squash,1,1+.48*squash)
      if(hits!==shown){piece.hammerFace(squash);shown=hits}
      const heat=hits>0?weight*Math.exp(-Math.max(0,t-impulse.time)*9.2)*state.power:0
      for(let i=0;i<n;i++){
        const at=(i/(n-1)-.5)*.641*bar.scale.x+bar.position.x
        const local=Math.exp(-((at-contact)**2)*469)
        piece.source[i]=clamp(strip.heat[i]+.163*local*heat)
      }
      piece.write(piece.source)
      state.heat=piece.source[Math.floor(n*.72)]
      state.progress=squash/.28
    }}
}

function temper(kit) {
  const table=forgeTable(kit,.792)
  const metalGrip=metal(kit,0xad7e3a,.36,.78)
  const grip=kit.surface(0x391e16,.73,.02,{bumpMap:stipple(kit),bumpScale:.00056})
  const blade=billet(kit,table,{length:.709,height:.024,width:.112,blade:true,cells:112})
  blade.mesh.position.set(.079,.91,0)
  kit.rod(table,grip,[-.481,.91,0],[-.273,.91,0],.041,.038,18)
  for(const x of [-.471,-.455,-.308,-.293])kit.rod(table,metalGrip,[x,.91,0],[x+.009,.91,0],.042,.042,24)
  const leather=kit.surface(0x401c10,.68,.03,{map:grain(kit,'wood')})
  for(let i=0;i<12;i++){
    const band=kit.ring(table,leather,-.439+i*.011,.91,0,.04-i*.000113,.0057,32)
    band.rotation.set(0,Math.PI*.5-.038,.02)
  }
  kit.sphere(table,metalGrip,-.483,.91,0,.022,.042,.042,22)
  eased(kit,table,metalGrip,-.274,.911,0,.026,.077,.224,.011)
  for(const s of [-1,1]){
    kit.sphere(table,metalGrip,-.274,.911,s*.109,.014,.028,.021,18)
    kit.sphere(table,grip,-.274,.948,s*.035,.007,.004,.007,12)
  }
  foot(kit,table,-.044,.792,0,.83,.089,.42)
  for(const x of [-.375,.268]){
    foot(kit,table,x,.793,0,.082,.208)
    eased(kit,table,grip,x,.826,0,.067,.068,.207)
    eased(kit,table,metalGrip,x,.876,0,.062,.032,.136,.004)
    eased(kit,table,leather,x,.892,0,.054,.014,.104,.003)
  }
  const n=blade.cells
  const strip=createThermalStrip({cells:n,conductivity:.94})
  function reset(){strip.reset(0);blade.temper.fill(0)}
  return {mount:kit.group(table,.32,.85,0),kind:null,strip,reset,
    simulate(t,dt,state) {
      for(let i=0;i<n;i++){
        const u=i/(n-1)
        blade.source[i]=state.power * smooth(.035,.98,u) * (1-smooth(5.5,6.4,t))*.82
      }
      strip.step(dt,blade.source,clamp(state.cooling+smooth(6.11,7.23,t)*.79))
      for(let i=0;i<n;i++)blade.temper[i]=Math.max(blade.temper[i],smooth(.113,.604,strip.heat[i])*.928)
    },
    render(t,state) {
      blade.write(strip.heat)
      state.heat=strip.heat[n-1]
      state.temper=blade.temper[n-1]
      state.progress=clamp(t/9)
    }}
}

function welding(kit) {
  const table=forgeTable(kit,.786)
  const steel=kit.surface(0xa6acbc,.48,.75,{map:grain(kit),bumpMap:grain(kit),bumpScale:.00016})
  const copper=metal(kit,0xd18d56,.41,.76,.00014)
  const iron=metal(kit,0x4b4951,.55,.78,.00013)
  for(const sign of [-1,1]) {
    foot(kit,table,0,.786,.078*sign,.462,.157,.86)
    eased(kit,table,steel,0,.810,.078*sign,.452,.048,.149,.0017)
    for(const x of [-.213,.213]){
      eased(kit,table,iron,x,.845,.105*sign,.029,.019,.058,.002)
      kit.cylinder(table,copper,x,.859,.105*sign,.008,.008,.014,7)
      kit.ring(table,iron,x,.855,.105*sign,.009,.0014,18)
    }
  }
  const n=128
  const seam=billet(kit,table,{length:.396,width:.014,height:.0076,cells:n,bead:true})
  const bead=seam.mesh
  const positions=bead.geometry.attributes.position
  const rest=Float32Array.from({length:positions.count},(_,i)=>positions.getX(i))
  let shown=-1
  bead.frustumCulled=false
  const mount=kit.group(kit.object,-.197,.835,0)
  bead.position.set(0,.834,0)
  const tool=kit.group(kit.object,-.197,.835,0)
  // Copper contact shroud, dark inner bore, wire and recessed neck.
  // Leave the short plasma gap unobstructed at the end of the wire.
  const shroud=kit.group(tool,.003,.013,.001)
  shroud.quaternion.setFromUnitVectors(new Vector3(0,1,0),new Vector3(.036,.052,-.013).normalize())
  kit.lathe(shroud,copper,[[.0061,0],[.0084,0],[.0091,.0013],[.0113,.0241],
    [.012,.029],[.0121,.054],[.0111,.057],[.0071,.057],[.0061,0]],0,0,0,44)
  kit.cylinder(shroud,iron,0,.002,0,.0063,.0063,.003,32)
  kit.cylinder(shroud,copper,0,-.00084,0,.0036,.0032,.0057,36)
  const wire=kit.surface(0x44404a,.26,.73,{emissive:0x9acaee})
  kit.rod(tool,wire,[-.001,.0053,.001],[.0036,.013,.001],.00082,.00097)
  kit.rod(tool,iron,[.034,.055,-.01],[.074,.114,-.024],.014,.016,24)
  for(const [y,r] of [[.023,.011],[.032,.012],[.035,.012],[.038,.012],[.051,.012]]){
    kit.ring(shroud,iron,0,y,0,r,.00116,32)
  }
  kit.ring(shroud,copper,0,.0544,0,.0134,.0016,40)
  kit.tube(tool,iron,[[.071,.11,-.023],[.114,.149,-.04],[.196,.191,-.038],[.3,.215,-.04]],.016,28,12)
  const grip=kit.surface(0x542a21,.69,.08,{bumpMap:stipple(kit),bumpScale:.00013})
  kit.rod(tool,grip,[.144,.168,-.04],[.344,.228,-.04],.029,.026,24)
  for(let i=0;i<5;i++){
    const x=.141+.008*i
    kit.rod(tool,iron,[x,.168+.3*(x-.144),-.04],[x+.003,.169+.3*(x-.144),-.04],.0297,.0296,36)
  }
  const puddle=kit.surface(0x725947,.23,.69,{emissive:0xff9a32})
  const fusion=kit.sphere(mount,puddle,-.003,.0022,.0002,.0089,.0024,.0064,26)
  const strip=createThermalStrip({cells:n,conductivity:1.32})
  let last=-1
  function reset() {strip.reset();seam.temper.fill(0);last=-1}
  return {mount,kind:'weld',moving:[tool,bead],strip,reset,
    simulate(t,dt,state) {
      const u=t%5.8
      if(u<last)reset()
      last=u
      const f=clamp(u/4.55)
      const count=Math.floor(f*(n-1))
      strip.step(dt,0,clamp(.65+state.cooling))
      for(let i=0;i<=count;i++) {
        const strength=1-smooth(0,.057,Math.abs(i/n-f))
        strip.heat[i]=Math.max(strip.heat[i],strength*state.power*(1-smooth(4.5,4.7,u)))
        seam.temper[i]=Math.max(seam.temper[i],.69*strip.heat[i])
      }
    },
    render(t,state,fire) {
      const clock=t%5.8
      const f=clamp(clock/4.55)
      tool.position.x=-.198+(f-smooth(4.77,5.61,clock))*.396
      tool.position.y=.835+.093*smooth(4.55,4.89,clock)*(1-smooth(5.47,5.8,clock))
      tool.position.z=.00092*Math.sin(t*35)
      // Deposit the seam in material space. Scaling the whole bead
      // would slide every previously welded scallop under the torch.
      if(f!==shown){
        const edge=(f-.5)*.396
        for(let i=0;i<positions.count;i++)positions.setX(i,Math.min(edge,rest[i]))
        positions.needsUpdate=true
        bead.visible=f>.0001
        shown=f
      }
      seam.write(strip.heat)
      // The torch can retract without taking the arc and its smoke
      // with it. Switch the supply at the instant of contact so that
      // the last puff continues upward from the end of the bead.
      mount.position.set(-.198+f*.396,.835,tool.position.z)
      const cutting=clock>=4.513
      if(state.lit){
        if(cutting&&fire.state.lit)fire.extinguish(Math.max(0,state.time-(clock-4.513)))
        if(!cutting&&!fire.state.lit)fire.ignite(Math.max(0,state.time-clock))
      }
      const arc=state.power*smooth(.0,.046,clock)*(1-smooth(4.493,4.562,clock))
      state.arc=arc
      const surge=.937+.077*Math.sin(32.7*t+.94*Math.sin(9.38*t))+.054*Math.sin(13.13*t)
      wire.emissiveIntensity=.33*arc
      fusion.visible=arc>0
      fusion.scale.y=.0024+.00039*Math.sin(37.72*t)
      puddle.emissiveIntensity=arc*(3.52+.64*Math.cos(23.7*t))
      const motion=fire.state.travel
      motion.elapsed=clock
      motion.x=.396/4.55
      motion.until=4.55
      state.radiance=arc*surge
      state.heat=strip.heat[Math.floor(f*(n-1))]
      state.progress=f
    }}
}

function foundry(kit,cast) {
  const base=forgeTable(kit,.707)
  const iron=metal(kit,0x403d43,.54,.73)
  const brick=kit.surface(0xb56343,.83,.07,{map:grain(kit),bumpMap:stipple(kit),bumpScale:.0018})
  const stand=kit.group()
  const pot=kit.group(stand)
  const radius=cast?.146:.192, height=cast?.222:.265
  crucible(kit,pot,radius,height)
  const bed=kit.group()
  const noise=periodic(128,kit.seed+321)
  const skin=kit.map(pixels(256,(u,v,c)=>{
    const a=noise(u*8,v*8),b=noise(u*32+a,v*32+a),d=noise(u*128,v*128)
    const crust=smooth(.54,.79,.64*a+.29*b+.18*d)
    c[0]=255-173*crust
    c[1]=248-215*crust
    c[2]=220-203*crust
  }),256,256)
  const liquid=kit.surface(0xff9f4b,.24,.64,{map:skin,emissive:0xff7c14,emissiveIntensity:1.8,emissiveMap:skin,bumpMap:skin,bumpScale:.0011,side:DoubleSide})
  const copper=metal(kit,0xd08856,.37,.77)
  const bath=kit.mesh(pot,new RingGeometry(0,radius*.849,80,cast?5:15),liquid)
  bath.name='Molten surface'
  const vertices=bath.geometry.attributes.position
  const bathUV=bath.geometry.attributes.uv
  const body=createThermalBody({material:'copper',heat:cast?.929:.29,seed:kit.seed})
  const mount=kit.group()
  const pieces=[]
  let pour,ingot,detail
  const start=new Vector3(),end=new Vector3()
  if(cast){
    stand.position.set(-.231,1.158,0)
    pot.position.set(-radius,-height,0)
    const mould=kit.group(base,.067,.731,0)
    foot(kit,base,.067,.707,0,.53,.321,.91)
    kit.box(mould,iron,0,-.011,0,.493,.026,.301)
    for(const z of [-.129,.129])eased(kit,mould,iron,0,.052,z,.492,.105,.041,.004)
    for(const x of [-.221,.221])eased(kit,mould,iron,x,.052,0,.052,.105,.231,.004)
    for(const x of [-.211,.211])for(const z of [-.129,.129]){
      kit.cylinder(mould,copper,x,.108,z,.01,.01,.007,7)
      kit.ring(mould,iron,x,.104,z,.013,.0022,16)
    }
    ingot=kit.box(bed,liquid,.067,.749,0,.391,.03,.219)
    // The top of the ingot is independent of the sides. Capillary ripples
    // ease out with fluidity and with the declining stream at the lip.
    const film=new Uint8Array(64*36*4)
    const filmMap=kit.map(film,64,36)
    filmMap.generateMipmaps=false
    filmMap.minFilter=filmMap.magFilter
    const skinTop=kit.own(liquid.clone())
    skinTop.emissiveMap=filmMap
    skinTop.metalness=.314
    const top=kit.mesh(bed,new PlaneGeometry(.392,.219,56,32),skinTop)
    top.name='Casting surface'
    top.geometry.rotateX(-Math.PI*.5)
    top.position.x=.067
    const crust=top.geometry.attributes.position
    // First contact belongs to the leading drop. The pool keeps that
    // origin while the full stream walks across it. Hide the dry part
    // below the iron floor so it writes neither light nor a reflection.
    const arrivalTime=.846+Math.sqrt(2*(stand.position.y-.738)/9.81)
    const impactX=.025+.011*Math.sin(5.61*arrivalTime)-top.position.x
    const impactZ=.009*Math.sin(5.18*arrivalTime)
    const arrival=new Float32Array(crust.count)
    let filled=0
    for(let i=0;i<crust.count;i++){
      const x=crust.getX(i)-impactX,z=crust.getZ(i)-impactZ
      const d=Math.hypot(x*.938,z*1.164)
      const drag=.183*(noise(x*28,z*36)-.5)+.078*(noise(x*87,z*74)-.5)
      const edge=.021*smooth(.074,.104,Math.abs(z))+.026*smooth(.137,.192,Math.abs(x+impactX))
      arrival[i]=(1.84*d)*(1+drag)+edge
      filled=Math.max(filled,arrival[i]+.024)
    }
    const mist=kit.surface(0xfda450,.33,.41,{emissive:0xff9b37})
    const count=21
    const radii=Float32Array.from({length:4*count},kit.rand)
    const beads=kit.instances(bed,new IcosahedronGeometry(1,1),mist,count,(o,i,col)=>col.setScalar(.52+.33*kit.rand()))
    const bead=new Object3D()
    beads.frustumCulled=false
    detail=(t,rise,flow,molten)=>{
      const intensity=molten*smooth(0,.018,flow)*smooth(1.13,1.43,t)
      top.position.y=.731+rise
      const age=t-arrivalTime
      top.visible=age>0
      ingot.visible=age>=filled
      if(!top.visible){beads.visible=false;return}
      const energy=smooth(0,.54,molten)
      skinTop.emissive.copy(liquid.emissive)
      skinTop.emissiveIntensity=liquid.emissiveIntensity
      skinTop.color.copy(liquid.color)
      skinTop.roughness=liquid.roughness+.117
      const dx=end.x-.067,dz=end.z
      for(let i=0;i<crust.count;i++){
        const x=crust.getX(i)-dx,z=crust.getZ(i)-dz
        const d=Math.hypot(x,z)
        const border=(1-smooth(.141,.195,Math.abs(x+dx)))*(1-smooth(.079,.107,Math.abs(z+dz)))
        const depth=d+.009*Math.sin(49*x+13*z+4.71*t)+.006*Math.sin(73*z-1.66*t)
        const wake=.00256*Math.sin(123*depth-t*18.31)*Math.exp(-14*d)
        const slosh=.00086*Math.sin(53*x-25*z-t*8.4)+.00067*Math.sin(72*z+37*x+t*4.16)
        const scale=.00083*(noise(x*28,z*36)+noise(x*77,z*58)*.44-.64)*(1-molten)
        const wet=ingot.visible?1:smooth(-.023,.024,age-arrival[i])
        const level=border*(intensity*(wake+slosh-.00271*Math.exp(-d*d*1033))+scale)
        const lip=.0071*wet*(1-wet)*molten
        crust.setY(i,wet*(level+lip)-(1-wet)*(rise+.0018))
      }
      // A cool meniscus advances in from the mould walls. The incoming
      // stream exposes bright metal, washing the darker oxide outwards.
      const chill=.007+.086*(1-energy)+.021*smooth(4.44,6.17,t)
      for(let i=0;i<film.length;i+=4){
        const x=((i/4%64+.5)/64-.5)*.392
        const z=(((i/256|0)+.5)/36-.5)*.219
        const border=Math.min(.196-Math.abs(x),.1095-Math.abs(z))
        const dist=Math.hypot(x-dx,z-dz)
        const drift=intensity*.476*Math.sin(61*dist-6.175*t)*Math.exp(-dist*8.56)
        const dirt=noise(x*22+drift+1.12*energy,z*26-drift)
        const rough=noise(x*94,z*61)
        const weight=smooth(.008,.066,dist)*intensity+(1-intensity)
        const slag=smooth(.53,.71,dirt*.719+.281*rough)*weight
        const rim=.239+.761*smooth(-.004,chill,border+.011*(rough-.553))
        const value=.598*rim*(1-.746*slag)+(.398+.125*intensity)*(1-weight)
        film[i]=255*clamp(value*1.46)
        film[i+1]=255*clamp(value*value*1.81)
        film[i+2]=255*clamp(value*value*1.158)
        film[i+3]=255
      }
      filmMap.needsUpdate=true
      crust.needsUpdate=true
      top.geometry.computeVertexNormals()
      beads.visible=intensity>.001
      mist.emissiveIntensity=3.1*intensity
      if(!beads.visible)return
      for(let i=0;i<count;i++){
        const k=i*4,a=i*2.39
        const age=(radii[k]+t*(2.43+radii[k+1]*1.86))%1
        const r=.011+age*(.023+.066*radii[k+2])
        const y=(.019+.061*radii[k+1])*age*(1-age)*4
        const size=.0047*intensity*radii[k+3]*(1-age*.83)
        bead.position.set(end.x+r*Math.cos(a),top.position.y+y,end.z+r*Math.sin(a))
        bead.scale.set(size,size*(1+Math.abs(.5-age)),size)
        bead.updateMatrix()
        beads.setMatrixAt(i,bead.matrix)
      }
      beads.instanceMatrix.needsUpdate=true
    }
    pour=pouringMetal(kit,liquid)
    for(const side of [-1,1]){
      kit.rod(base,iron,[-.231,.703,.244*side],[-.231,1.158,.244*side],.024)
      kit.rod(base,copper,[-.231,1.158,.252*side],[-.231,1.158,.162*side],.027)
      kit.rod(stand,iron,[0,0,.175*side],[-radius,-height*.4,.195*side],.021)
      kit.rod(stand,iron,[-.062,-.017,.168*side],[-.009,0,.175*side],.014)
      kit.rod(stand,iron,[0,0,.175*side],[-.026,0,.089*side],.014)
      kit.rod(base,iron,[-.231,.729,.203*side],[-.231,.729,.282*side],.037)
      foot(kit,base,-.231,.707,.24*side,.193,.139)
      eased(kit,base,iron,-.231,.72,.24*side,.169,.026,.13,.007)
      for(const x of [-.29,-.174])kit.cylinder(base,copper,x,.74,.24*side,.013,.013,.015,6)
      kit.rod(base,iron,[-.231,1.158,.251*side],[-.231,1.158,.267*side],.021,.021,8)
      kit.ring(base,copper,-.231,1.062,.244*side,.024,.0045,24)
    }
  } else {
    pot.position.set(0,.714,0)
    foot(kit,base,0,.707,0,.591,.566,.8)
    for(let i=0;i<14;i++){
      const a=i/14*TAU
      const block=eased(kit,base,brick,.252*Math.cos(a),.789,.252*Math.sin(a),.112,.151,.093,.006)
      block.rotation.y=-a+Math.PI*.5
    }
    const rand=random(kit.seed)
    for(let i=0;i<22;i++){
      const a=i*2.399,r=Math.sqrt(i/22)*.119
      const piece=eased(kit,pot,copper,r*Math.sin(a),.2+rand()*.041,r*Math.cos(a),.042,.061,.041,.0041)
      piece.rotation.set(rand()*.7,rand()*TAU,rand()*.7)
      pieces.push({piece,y:piece.position.y,tilt:piece.rotation.z,delay:rand()*.47,size:.664+.61*rand()})
    }
    kit.cylinder(base,iron,0,.734,0,.231,.244,.056,42)
    kit.ring(base,iron,0,.823,0,.301,.009,64)
    kit.ring(base,iron,0,.746,0,.302,.008,64)
    mount.position.set(0,.91,0)
  }
  // A horizontal free surface clipped by the tilted inner wall. Radial
  // intersections shrink as the back of the cup becomes exposed.
  function freeSurface(angle,depth,t,molten,drain=0){
    const slope=Math.tan(angle)
    // The local plane has gradient tan(angle). Its intersection with
    // the conical wall is an ellipse, truncated by the circular floor.
    const bottom=.033
    const gradient=.18*radius/(height-bottom)
    const inner=radius*.68+gradient*(depth-bottom)
    const back=inner*(slope*gradient-1)/(1+slope*gradient)
    const cut=angle>0 ? Math.max(back,(bottom-depth)/slope+inner) : back
    const closed=cut<=back+1e-8
    const ringCount=cast?5:15
    const segments=closed?80:79
    const middle=(cut+inner)*.5
    for(let i=0;i<vertices.count;i++){
      const index=i%81,rho=(i-index)/(81*ringCount)
      const u=index>segments?0:index/segments
      const a=Math.PI*(2*u-1)
      const rimX=middle+Math.cos(a)*(inner-cut)*.5
      const rimY=depth+(rimX-inner)*slope
      const r=inner+gradient*(rimY-depth)
      // The last wedge shrinks towards the pouring lip. Dropping
      // its plane would leave the stream floating in an empty cup.
      const x=inner+(middle+(rimX-middle)*rho-inner)*(1-drain)
      const z=rho*(u<.5?1:-1)*Math.sqrt(Math.max(0,(1-drain)*(r*r-rimX*rimX)))
      const roll=(1-rho*rho)*molten
      const ripple=roll*(.0024*Math.sin(52*x+31*z-t*4.29)+.0017*Math.cos(73*z-24*x+t*3.82))
      const y=depth+(x-inner)*slope+ripple
      vertices.setXYZ(i,x,y,z)
      const warp=molten*(cast?.012:.049)*(1-rho*.66)
      bathUV.setXY(i,.5+.5*x/inner+warp*Math.sin(38*z-t*1.41),.5+.5*z/inner+warp*Math.cos(28*x+t*1.69))
    }
    vertices.needsUpdate=bathUV.needsUpdate=true
    bath.geometry.computeVertexNormals()
    bath.frustumCulled=false
  }
  const controls={power:1,cooling:0}
  const out=[0,0,0]
  return {mount,kind:cast?'embers':'forge',height:cast?.15:.19,width:cast?.15:.32,
    moving:[stand,bed,pour?.mesh],body,reset:body.reset,
    simulate(t,dt,state){
      controls.power=state.power*(cast?1-smooth(4.4,5.3,t):1)
      controls.cooling=clamp(state.cooling+(cast?smooth(5,6,t)*.63:0))
      body.step(dt,controls)
    },
    render(t,state,fire){
      const molten=body.state.liquid
      state.heat=body.state.heat
      state.liquid=molten
      sampleThermalStateColor(body.state,out)
      liquid.emissive.setRGB(Math.max(0,out[0]-.43),Math.max(0,out[1]-.18)*.29,Math.max(0,out[2]-.072)*.067)
      liquid.emissiveIntensity=.989+.038*Math.sin(t*5.2)
      skin.offset.set(.032*Math.sin(t*1.43)*molten,(.105*Math.sin(.971*t)+.126*Math.sin(.51*t))*molten)
      liquid.roughness=.53-.31*molten
      liquid.color.setRGB(.29+.45*molten,.114+.19*molten,.046+.086*molten)
      if(cast) {
        const pourProgress=smooth(1.148,4.981,t)
        const tilt=smooth(.27,.914,t)*(1-smooth(4.89,6.42,t))
        const slope=tilt*(.82+.535*pourProgress)
        stand.rotation.z=-slope
        const draining=smooth(4.56,4.819,t)
        const depth=height*(.76+.241*tilt)
        if(t<4.819)freeSurface(slope,depth,t,molten,draining)
        bath.visible=t<4.819
        const rise=.007+.087*pourProgress
        ingot.position.y=.731+(rise-.0056)*.5
        ingot.scale.y=rise-.0056
        const valve=smooth(.846,1.13,t)*(1-smooth(4.513,4.813,t))
        const travel=Math.sqrt(2*(stand.position.y-.731-rise)/9.81)
        const arrival=t-travel
        const impact=smooth(.846,1.13,arrival)*(1-smooth(4.513,4.813,arrival))
        start.copy(stand.position)
        start.x-=.019*Math.cos(slope)
        start.y+=.019*Math.sin(slope)
        end.set(.025+.052*impact+.011*Math.sin(t*5.61),.731+rise,.009*Math.sin(5.18*t))
        const width=.0193*molten*state.power*(.97+.052*Math.sin(7.11*t)+.03*Math.sin(11.13*t))
        const tail=clamp((t-4.813)/travel),head=clamp((t-.846)/travel)
        pour.update(start,end,width,t,tail,head,travel)
        detail(t,rise,width*impact,molten)
        mount.position.copy(end)
        fire.object.visible=width*impact>.002
        state.progress=pourProgress
        state.flow=molten*(.271*valve+.729*impact)
        state.contactX=end.x
      } else {
        copper.emissive.copy(liquid.emissive)
        copper.emissiveIntensity=.196+.486*molten
        for(const {piece,y,tilt,delay,size} of pieces){
          const soft=smooth(delay,.795+.42*delay,molten)
          const q=size*(1-.82*soft)
          piece.position.y=y-soft*.072
          piece.rotation.z=tilt+.395*soft*Math.cos(delay*32.25)
          piece.scale.set(q*(.53+.78*delay),Math.max(.019,q*(.73+.27*size-.59*soft)),q*(1.39-.54*delay))
          piece.visible=soft<.977
        }
        freeSurface(0,.156+molten*.063,t,molten)
        state.progress=molten
      }
    }}
}

const builders={forge:brickForge,forging:hammer,temper,weld:welding,melt:k=>foundry(k,false),cast:k=>foundry(k,true)}
export const metalworkNames=Object.freeze(Object.keys(builders))

export async function createMetalwork({renderer,preset='forge',seed=6138,quality='balanced',intensity=1,cooling=0,...options}={}) {
  choice(preset,builders,'metalwork preset')
  number(intensity,'intensity',0,2); number(cooling,'cooling',0,1)
  const kit=workshop(seed),object=kit.object
  object.name='FireyJS • '+preset
  let plan
  try {
    await prepareMetal(kit)
    if(preset==='forge')await prepareCarbon(kit,renderer,quality)
    plan=builders[preset](kit)
    batchRigid(kit,object,[...plan.moving??[],plan.mount])
  } catch(e) {kit.dispose();throw e}
  const state={time:0,elapsed:0,lit:true,power:1,heat:0,cooling:0,liquid:0,temper:0,progress:0}
  const light=new PointLight(0xff6321,0,1.65)
  light.position.set(.044,.976,.081)
  object.add(light)
  let fire,disposed=false,previous=0
  if(plan.kind) {
    try {
      fire=await createFire({renderer,preset:plan.kind,quality,seed,
        height:plan.height,width:plan.width,intensity,initialBurst:false,
        coldStart:preset==='weld',sparkPattern:preset==='forging'?'scale':'flare',...options})
      plan.mount.add(fire.object)
      if(preset==='weld')fire.state.travel={elapsed:0,x:0,until:0}
      // When the stream shuts off, hiding a light with the particle group
      // changes the light count. The renderer would then compile a new
      // pipeline for every lit surface in the shop during the shot.
      if(fire.light&&(preset==='cast'||preset==='weld'))plan.mount.add(fire.light)
    } catch (e) {kit.dispose();throw e}
  }
  function set(changes) {
    const next=number(changes.intensity??intensity,'intensity',0,2)
    const chill=number(changes.cooling??cooling,'cooling',0,1)
    fire?.set(changes)
    intensity=next;cooling=chill
  }
  function update(time) {
    if(disposed)return state
    number(time,'time',0)
    if(time<previous)reset()
    state.power=state.lit?Math.min(1,intensity):0
    state.cooling=state.lit?cooling:1
    const steps=Math.min(3600,Math.ceil((time-previous)*30))
    if(steps>0) {
      const dt=(time-previous)/steps
      // Halt the tool when the source is shut off. Heat conduction and
      // cooling continue on the world clock while work is suspended.
      const clock=state.elapsed
      const moving=state.power>0
      for(let i=1;i<=steps;i++)plan.simulate(clock+(moving?i*dt:0),dt,state)
      if(moving)state.elapsed=clock+(time-previous)
    }
    state.time=previous=time
    plan.render(state.elapsed,state,fire)
    fire?.update(time)
    if(kit.carbon&&fire)kit.carbon.respond(fire.state,.393,fire.profile.width)
    if(fire?.light&&!fire.object.visible)fire.light.intensity=0
    light.intensity=state.heat**4*(preset==='temper'?.029:preset==='forging'?.41:.52)
    if(preset==='forging'){
      const hit=fire.state.power
      light.intensity+=hit*.129
      light.position.x=state.contactX
      light.position.y=.969+hit*.021
    }
    if(preset==='weld'){
      light.position.copy(plan.mount.position)
      light.position.y+=.038
      light.color.setHex(0x758aff)
      light.intensity*=.312*state.radiance
      if(fire.light)fire.light.intensity*=state.radiance
    }
    if(preset==='melt'){
      light.position.y=1.054
      light.intensity*=.689
    }
    if(preset==='cast'){
      light.position.set(-.31+(state.contactX+.31)*state.progress,1.14-state.progress*.122,0)
      light.intensity*=.314+.226*state.flow
    }
    return state
  }
  function reset() {
    fire?.reset()
    plan.reset()
    state.lit=true;state.elapsed=0;previous=0
    return update(0)
  }
  function ignite(){
    if((preset==='cast'&&state.elapsed>6.56)||(preset==='temper'&&state.elapsed>6.4)){
      const world=state.time
      reset()
      previous=state.time=world
      fire?.update(world)
    }else{state.lit=true;fire?.ignite()}
  }
  function extinguish(){state.lit=false;fire?.extinguish()}
  function dispose() {
    if(disposed)return
    disposed=true;light.dispose();fire?.dispose();kit.dispose()
  }
  update(0)
  return {object,fire,preset,state,strip:plan.strip,body:plan.body,update,set,reset,ignite,extinguish,dispose,
    get needsFrame(){
      if(disposed)return false
      if(preset==='cast'||preset==='temper'){
        if(state.elapsed>=9&&state.heat<.018)return false
      }
      return (state.lit&&intensity>0)||state.heat>.009||!!fire?.needsFrame
    }
  }
}
