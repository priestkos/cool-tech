import { streamNoise } from './plunge.js'

const g=9.81, tau=Math.PI*2
const sat=x=>Math.min(1,Math.max(0,x))
const ramp=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u)}
const mix=(a,b,t)=>a+(b-a)*t
const bell=x=>Math.exp(-x*x)

// Each pair is a point in the normal/vertical plane, in units of local H.
// At launch the sheet doubles back underneath the lip. The brackets of
// the moving tip include the inside face of the hollow, down to the toe.
const lip=[
  [-3.6,0],[-2.9,.05],[-2.2,.23],[-1.45,.49],[-.82,.77],[-.18,.97],
  [.36,1.055],[.79,.991],[1.092,.84],[1.247,.624],[1.242,.532],
  [1.158,.512],[.949,.683],[.653,.769],[.429,.697],[.291,.51],
  [.302,.283],[.465,.094],[.736,.014],[1.061,0],[1.55,0],[2.12,0],[2.87,0],[3.6,0]
]
const tip=[0,0,0,0,0,0,.045,.18,.51,.86,1,.987,.68,.28,.05,0,0,0,0,0,0,0,0,0]
// A compact, equally parameterised table avoids spline evaluation per
// vertex. Its index is a material station, not the folded world Z.
const resolution=768
function profileTable(){
  const data=new Float32Array((resolution+1)*5)
  for(let i=0;i<=resolution;i++){
    const s=i/resolution, d=(s-.5)*7.2, f=s*(lip.length-1)
    const j=Math.min(lip.length-2,Math.floor(f)), u=f-j
    function cubic(k){
      const read=index=>k===2?tip[index]:lip[index][k]
      const a=read(Math.max(0,j-1)),b=read(j),c=read(j+1),e=read(Math.min(lip.length-1,j+2))
      return b+.5*u*((c-a)+u*(2*a-5*b+4*c-e+u*(3*(b-c)+e-a)))
    }
    const p=i*5
    data[p]=cubic(0)-d
    data[p+1]=Math.max(0,cubic(1))
    data[p+2]=sat(cubic(2))
    data[p+3]=bell((d+.56)/1.01)
    data[p+4]=bell((d+.92)/1.44)
  }
  return data
}
const section=profileTable()
// Solve the first time-of-contact on the very same curve used for rendering.
// Keep a 0.1% separation to avoid coincident surface triangles at impact.
let contactDrop=Infinity,contactZ=0,contactRest=0
for(let i=0;i<=resolution;i++) {
  const p=5*i,weight=section[p+2]
  if(weight>.5&&section[p+1]/weight<contactDrop){
    contactDrop=section[p+1]/weight
    contactRest=(i/resolution-.5)*7.2
    contactZ=contactRest+section[p]+.318*weight
  }
}

// Integrate arc length along the three limiting profiles once. This
// gives the film a material coordinate even on a vertical tangent.
function makeRail(){
  const count=resolution+1, values=new Float32Array(count*8)
  const px=[0,0,0],py=[0,0,0],arc=[0,0,0]
  for(let i=0;i<count;i++){
    const j=i*5,k=i*4
    const s=(i/resolution-.5)*7.2
    const q=section[j],y=section[j+1],tip=section[j+2],round=section[j+4]
    values[k]=q;values[k+1]=y;values[k+2]=tip;values[k+3]=section[j+3]
    values[k+count*4]=round
    for(let stage=0;stage<3;stage++){
      const tx=s+(stage===0?.14*round:q+(stage===2?.318*tip:0))
      const ty=stage===0?.96*round:y-(stage===2?contactDrop*tip:0)
      if(i)arc[stage]+=Math.hypot(tx-px[stage],ty-py[stage])-7.2/resolution
      px[stage]=tx;py[stage]=ty
      values[k+count*4+stage+1]=arc[stage]
    }
  }
  return values
}
const rail=makeRail()

// Coordinates in metres, +Z landward. The arrival of each incoming swell is
// independent of frame rate. A host may supply the shoreline as a function
// of x, a bottom sampler and a directional incident wave per front ID.
export function createSurfZone({seed=0,level=0,shore=0,height=.66,length=10,forcing,period=forcing?.period??4.8,
    slope=.16,bed,coast,incident,obliquity,impactTime=period*.625,exposure,cacheLaunch=!(forcing||incident||bed||coast||exposure)}={}) {
  // Alongshore wave slowness is conserved over parallel depth contours.
  const carrier=forcing?.stats
  obliquity??=carrier?.meanFrequency>0?Math.max(-.76,Math.min(.76,
    -length*carrier.meanWavenumber[0]/(period*carrier.meanFrequency))):.18
  if(![seed,level,shore,height,length,period,slope,obliquity,impactTime].every(Number.isFinite)||
     height<=0||period<=0||length<=0||slope<=0)throw RangeError('Invalid breaker')
  const noise=streamNoise(seed^0x15df123),speed=length/period
  const shoreAt=coast??(()=>shore)
  const bottom=bed??((x,z)=>level+(z-shoreAt(x))*slope)
  const control=exposure??(()=>1)
  if(forcing&&(incident||typeof forcing.incident!=='function'||typeof forcing.phaseOffset!=='function'||
      !Number.isFinite(forcing.period)||Math.abs(forcing.period-period)>1e-8))
    throw RangeError('Use one forcing with a matching carrier period')
  const swell=forcing?.incident??incident??(()=>1)
  // Phase shifts are tied to the nominal front, never recursively to
  // the previous impact. Replay and asynchronous body queries agree.
  function arrivalAt(line,id){
    if(!Number.isSafeInteger(id))throw RangeError('Outside surf clock')
    const t=line.arrival+id*period
    if(!Number.isFinite(t))throw RangeError('Outside surf clock')
    if(!forcing)return t
    const phase=forcing.phaseOffset(line.x,t,id)
    if(!Number.isFinite(phase)||Math.abs(phase)>.1*period)throw RangeError('Invalid incident phase')
    const arrival=t+phase
    if(!Number.isFinite(arrival))throw RangeError('Outside surf clock')
    return arrival
  }
  function previousAt(line,t){
    if(!Number.isFinite(t))throw RangeError('Outside surf clock')
    // The phase stays within a tenth of a period. Check neighbours too:
    // subtraction can round an exact negative arrival into the prior cycle.
    let id=Math.floor((t-line.arrival)/period)
    let at=arrivalAt(line,id)
    for(let i=0;i<3;i++){
      const before=t<at
      const nextId=id+(before?-1:1)
      const next=arrivalAt(line,nextId)
      if(before?next>=at:next<=at)break
      if(before?t>=next:t<next)return before?nextId:id
      at=next
      id=nextId
    }
    throw RangeError('Outside surf clock')
  }
  // Two depth probes and a regularized derivative keep a small stone
  // from rotating an entire cross section by ninety degrees.
  function transect(x,out={}){
    const edge=shoreAt(x)
    const slope0=(bottom(x,edge-.28)-bottom(x,edge-2.58))/2.3
    const inclination=Math.max(.028,Math.min(.5,slope0))
    const local=height*(1+.133*noise(x*.31,8.4)+.051*noise(x*1.14,3.8))*sat(control(x))
    const d=Math.min(length*.47,Math.max(.7,local*.706/inclination))
    const depth=Math.max(.03,level-bottom(x,edge-d))
    const approach=Math.min(1.47,Math.max(.69,Math.sqrt(g*depth)/speed))
    const arrival=impactTime-obliquity*x/speed+.18*noise(.51*x,5.9)+.061*noise(x*1.23,21)+.013*noise(4.75*x,37)+.004*noise(8.7*x,44)+
      .39*(1-approach)
    out.x=x;out.edge=edge;out.breakAt=edge-d;out.depth=depth;out.arrival=arrival
    out.height=local;out.slope=inclination
    out.plunge=ramp(.049,.139,inclination)
    out.speed=speed;out.level=level
    return out
  }
  // How hard each station is struck, fixed per wave. The surface and the
  // airborne sheets share it, so drops rise where the splash-up is highest.
  const saltOf=id=>6.37*(((id*29)%61+61)%61)
  const clump=(x,id)=>{
    const s=saltOf(id)
    return sat(.5+.48*noise(1.31*x+s,s*.37)+.31*noise(3.17*x-s,9.1))
  }
  // The crest throws water up in a few unequal plumes with open gaps, never
  // as one curtain. `gain` is 0 in a gap, up to 1 on the tallest of each
  // three; `side` runs from -1 to 1 across a plume, so that it can fan out.
  function plume(x,id,out={}){
    const pitch=2.6,s=saltOf(id),q=x/pitch+.37*s
    out.gain=out.side=0
    for(let k=Math.floor(q)-1;k<=Math.floor(q)+1;k++){
      const rank=[1,.42,.7][((k+id+1)%3+3)%3]*(1+.12*noise(k*3.7,s))
      const side=(q-k-.5-.24*noise(k*5.3+.4,s+3))/(.17+.25*rank),gain=rank*bell(1.3*side)
      if(gain>out.gain){out.gain=Math.min(1,gain);out.side=Math.max(-1,Math.min(1,side))}
    }
    return out
  }
  // Uneven foam of the same event over its age, for the shallow solver.
  function froth(x,age,id){
    const s=saltOf(id),spot=noise(2.2*x+s,2.1*age-s)+.45*noise(5.1*x-s,4.6*age)
    return mix(1,.12+1.05*ramp(-.42,.46,spot+.5*(clump(x,id)-.5)),ramp(.1,.42,age))
  }
  function impact(line,id=0,out={}){
    const time=arrivalAt(line,id),x=line.x
    const emission=swell(x,line.arrival+id*period,id)
    if(!Number.isFinite(emission))throw RangeError('Invalid incident wave')
    const gain=Math.min(1.3,Math.max(0,emission))
    const h=Math.min(.126*length,line.height*gain)
    out.x=x;out.y=level;out.z=line.breakAt+mix(.11,contactZ,line.plunge)*h
    out.id=id;out.time=time;out.height=h
    out.duration=Math.sqrt(2*contactDrop*h/g)
    out.rest=line.breakAt+contactRest*h
    out.vx=-speed*obliquity;out.vz=speed+.32*h/Math.max(.1,out.duration)
    out.vy=-g*out.duration*line.plunge
    out.energy=.5*g*h*h*(.38+.62*line.plunge)
    out.width=.13+.33*h
    return out
  }
  // Reuse a pair only on a fixed coast with deterministic launch
  // conditions. The query path also reuses lines at changing X.
  const fronts=cacheLaunch?new WeakMap():null
  function prepare(line,t,a={}){
    const previousPair=fronts?.get(a)
    if(!previousPair||previousPair.x!==line.x||previousPair.arrival!==line.arrival||
       previousPair.height!==line.height||previousPair.plunge!==line.plunge||
       previousPair.breakAt!==line.breakAt||!(t>=a.old?.time&&t<a.next?.time)){
      const previous=previousAt(line,t)
      impact(line,previous,a.old??={})
      impact(line,previous+1,a.next??={})
      if(fronts){
        const copy=previousPair??{}
        copy.x=line.x;copy.arrival=line.arrival;copy.height=line.height
        copy.breakAt=line.breakAt;copy.plunge=line.plunge
        if(!previousPair)fronts.set(a,copy)
      }
    }
    const {old,next}=a
    const shoreAge=t-old.time
    const interval=next.time-old.time
    const fraction=shoreAge/interval
    const hit=a.hit=fraction<.5?old:next
    const age=t-hit.time,x=line.x,h=hit.height
    // Both sides of the reset are flat. Use event-relative SI time for
    // gravity and material travel, but phase time for the blending window.
    const cycleAge=(fraction<.5?fraction:fraction-1)*period
    const launch=hit.duration
    const lift=ramp(-.95-launch,-launch,age)
    // The fold is gone before it is thin. The last few centimetres of an
    // overhang would draw a dark hairline through the foam.
    const contact=ramp(.17,.38,age)
    const flight=sat(1+age/Math.max(.0001,launch))
    const gain=h>0?ramp(-.49*period,-.29*period,cycleAge)*(1-ramp(Math.min(.51,.2*period),.335*period,cycleAge)):0
    a.id=hit.id;a.t=t;a.line=line;a.age=age;a.height=h;a.front=line.breakAt+speed*age
    a.fold=lift*line.plunge*(1-contact)
    // At impact the film must collapse onto the roller, never roll back
    // through the air. First shrink the pocket about the contact point.
    // Unfold only the small remaining strip, under the turbulent surface.
    a.crush=.69*line.plunge*ramp(0,.38,age)*(1-ramp(.55,1.08,age))
    // Pin common rows across adjacent crest sections to the same material
    // station. A grid fixed in shore coordinates can connect an inner face
    // to the outside of its neighbour while the lip is overturning.
    const start=line.edge-.765*length,end=start+.807*1.24*length
    const margin=Math.min(a.front-start,end-a.front)
    a.focus=gain*ramp(.04,.19,margin/length)
    // After touchdown the fine rows also have to resolve the splash-up.
    a.extent=Math.max(0,Math.min((2.16+.74*ramp(0,.15,age))*Math.max(.026,h),.88*margin))
    a.flight=flight;a.gain=gain
    a.flowTime=Math.max(0,Math.min(1.5,age+.94))
    a.travel=.76*a.flowTime+.51*a.flowTime*a.flowTime
    a.drain=ramp(.04,.49,age)
    a.roll=ramp(.0,.44,age)
    a.spill=lift*(1-line.plunge)
    a.texture=noise(.77*x,.72*t)+.43*noise(2.61*x,1.94*t)
    a.feather=ramp(-.98,-.21,age)*(1-ramp(.12,.79,age))
    a.wavePhase=line.breakAt+length*fraction
    a.carrier=forcing||incident?mix(old.height,next.height,ramp(.1,.9,fraction)):line.height
    a.crestPatch=sat(.71+.34*noise(x*1.19,.47*t)+.23*noise(3.54*x,2.1*t))
    a.hitAge=shoreAge
    // The falling lip presses the trough down and pushes a second, lower
    // swell up just shoreward of itself. Both start at the touchdown and
    // move on with it. Lobes let the rolling front run ahead unevenly.
    const struck=clump(x,old.id),lobes=struck-.5
    a.salt=saltOf(old.id)
    a.ahead=.64*old.height
    a.roller=old.z+a.ahead+Math.min(2.4,speed*shoreAge*(1-.114*shoreAge))+.42*lobes*ramp(.08,.9,shoreAge)
    a.dent=Math.min(.2*old.height,.34*line.depth)*line.plunge*(.72+.5*struck)*ramp(0,.1,shoreAge)*(1-ramp(.16,.5,shoreAge))
    a.tear=ramp(.12,.95,shoreAge)
    const runDuration=Math.sqrt(Math.max(.01,old.height)*2/g)/line.slope
    const washTime=Math.max(.3,runDuration*1.4),run=sat(shoreAge/washTime)
    const energy=old.height/(.5+line.slope*3.1)*(1-ramp(.81,1,fraction))
    // The bore reaches the sand at speed, slows uphill and drains over the
    // longer remainder. Height and flow come from the same warped arch.
    const arch=Math.PI*run**.72,lifted=Math.max(0,Math.sin(arch))
    a.uprush=energy*.393*lifted**1.39
    // Shoreline speed, d(uprush)/dt over the slope. The product of the
    // powers tends to a constant at the toe, so floor run to stay finite.
    a.wash=run<1?energy*.393*1.39*.72*Math.PI*Math.max(.001,run)**-.28*
      Math.max(0,Math.sin(Math.max(arch,Math.PI*.001**.72)))**.39*Math.cos(arch)/(washTime*line.slope):0
    a.run=run
    a.back=energy*ramp(.45,.87,run)*(1-ramp(.88,1,run))
    a.residual=ramp(0,.12,shoreAge)*Math.exp(-.59*shoreAge)*old.height*(1-ramp(.84,1,fraction))
    a.rollerStrength=ramp(.0,.17,shoreAge)*Math.exp(-1.28*shoreAge)*old.height*(1-ramp(.84,1,fraction))*(1+.62*lobes)
    a.pore=noise(x*4.77-.43*t,t*2.83)
    a.airStrip=sat(.64+.25*noise(x*2.45,.68*t)+.15*noise(x*4.69,.95*t))
    // Narrow streams stretch the unsupported lip at different rates.
    // Fade their extra displacement and its derivative to zero before
    // touchdown so the measured impact time still belongs to the crest.
    const braid=.52*noise(x*2.56-.17*t,1.66*t)+.34*a.pore+.19*noise(x*6.86+.27*t,2.39*t)
    a.fringe=.175*braid*a.fold*a.feather*(1-ramp(.5,1,a.flight))
    return a
  }
  // Shared horizontal displacement so root finding cannot drift from point().
  function horizontalShift(a,scaled,q,lift,round,squeeze=a.crush*(1-ramp(2.84,3.55,Math.abs(scaled)))){
    const carry=mix(.14*round,q+lift*.318*a.flight,a.fold)
    return a.height*a.gain*mix(carry,contactZ-scaled,squeeze)
  }
  function worldZAt(a,s){
    if(!(a.gain>0))return s
    const scaled=(s-a.front)/Math.max(.02,a.height)
    const k=(scaled/7.2+.5)*resolution
    if(!(k>0&&k<resolution))return s
    const i=Math.floor(k),f=k-i,p=5*i
    const q=mix(section[p],section[p+5],f)
    const lift=mix(section[p+2],section[p+7],f)
    const round=mix(section[p+4],section[p+9],f)
    return s+horizontalShift(a,scaled,q,lift,round)
  }
  function point(a,z,out={}) {
    const {x,edge}=a.line, rel=z-edge, h=a.height
    const distance=z-a.front
    const scaled=distance/Math.max(.02,h)
    const offshore=sat(-rel*.34)
    const theta=(z-a.wavePhase)*tau/length
    const envelope=1-ramp(24,78,-rel)
    // The carrier remains continuous when the local high-resolution
    // window advances to the next front. It fades out beneath the curl.
    const short=.074*noise(.57*x-.071*a.t,.87*z-.32*a.t)+.034*noise(1.21*x+.11*a.t,1.37*z-.72*a.t)
    const background=a.carrier*envelope*offshore*(.186*Math.cos(theta)+.063*Math.cos(2*theta+.53)+short)
    let heightY=background,dz=0,density=0,film=0,spent=0,velocity=0
    const k=(scaled/7.2+.5)*resolution
    const index=Math.max(0,Math.min(resolution-1,Math.floor(k))),w=sat(k-index)
    const r=4*(resolution+1+index)
    const base=mix(rail[r+1],rail[r+5],w)
    const curl=mix(rail[r+2],rail[r+6],w),impact=mix(rail[r+3],rail[r+7],w)
    const arc=mix(base,mix(curl,impact,a.flight),a.fold)
    const size=Math.max(.02,h)
    const mt=distance+arc*size-a.travel
    if(k>0&&k<resolution&&a.gain>0){
      const i=Math.floor(k),f=k-i,p=5*i
      const lift=mix(section[p+2],section[p+7],f)
      const round=mix(section[p+4],section[p+9],f)
      const peak=mix(section[p+3],section[p+8],f)
      const mask=1-ramp(2.94,3.6,Math.abs(scaled))
      const q=mix(section[p],section[p+5],f)
      const y=mix(section[p+1],section[p+6],f)
      const drop=lift*(contactDrop-.001)*a.flight*a.flight*(1-ramp(.24,.365,a.age))
      const streak=noise(x*3.2-.41*a.t,2.45*distance-1.42*a.t)
      const rough=peak*(.012*a.texture+.008*streak)*(1-lift)*(1-ramp(1.9,2.4,scaled))
      // The forward tangent reverses before the inner face turns upward.
      // Synced linear interpolation would make the strip cut through itself.
      const cap=mix(round*(.87+.09*a.gain),y-drop,a.fold**4)+rough+a.fringe*lift
      const squeeze=a.crush*(1-ramp(2.84,3.55,Math.abs(scaled)))
      dz=horizontalShift(a,scaled,q,lift,round,squeeze)
      heightY=mix(background,h*cap*(1-.92*a.roll)*(1-squeeze*.68),a.gain*mask)
      // Two successive foam patches travel in arc length across the
      // turning point. Use the same coordinates as the rendered sheet.
      const tail=noise(2.74*x-.28*a.flowTime,.92*mt)
      const pore=noise(6.52*x+1.41*mt,3.8*mt-.71*x)
      const swept=bell((mt+.19*size+.062*tail)/(.34*size+.082))
      const young=bell((mt+.91*size+.1*streak)/(.49*size+.07))
      const coverage=sat(.65+.37*tail+.34*pore+.14*a.pore)
      const crown=(.96*swept+.57*young+.17*peak+.26*lift)*a.feather*a.crestPatch*coverage
      heightY+=crown*(.025*pore+.038*tail)*size*(1-a.roll)*(1-lift*a.flight)
      const rim=lift*lift*a.fold*a.feather*(.48+.38*tail+.28*pore)
      const worn=mix(1,ramp(.38,.94,coverage),a.tear)
      density=sat(crown+rim+(a.roll*worn+a.spill)*peak*.8*a.gain)
      velocity=speed*a.gain*peak*(.65+.65*a.fold)
      film=lift*a.fold
      spent=lift*ramp(.04,.3,a.crush)*(1-ramp(.4,.62,a.age))
    }
    const worldZ=z+dz
    const s=worldZ-edge
    out.torn=1
    if(rel> -6){
      const xz=noise(1.9*x-.17*a.t,1.31*worldZ+.74*a.t)
      const carried=worldZ-a.roller
      // Steep towards the beach, drawn out behind.
      const reach=.35+.55*a.hitAge
      const roller=bell(carried/(carried>0?.74*reach:reach))*a.rollerStrength
      // Lumps turn over inside the front. Behind it the raft stays on the
      // water and tears into strands along the flow, with holes between.
      const lump=noise(2.43*x+a.salt,2.71*carried+1.83*a.hitAge)
      const strand=noise(3.71*x+.46*xz-a.salt,1.07*worldZ-.31*a.hitAge)
      const clot=mix(1,ramp(-.62,.34,lump+.4*strand),a.tear)
      const raft=mix(1.3,1.5*ramp(-.2,.5,strand+.36*lump),a.tear)
      const trail=bell((carried+.46+.23*a.hitAge)/(1.11+.53*a.hitAge))*a.residual
      const retreat=bell((s+.78+1.63*a.run)/1.22)*a.back
      const wash=a.uprush*ramp(-2.39,-.21,s)
      const wrack=.041*xz+.019*noise(5.33*x,4.52*worldZ+2.55*a.t)
      // The same holes thin the solver's foam just behind the front. They
      // are gone before the run-up starts to carry its own foam.
      out.torn=1-.8*a.tear*(1-ramp(1.1,1.9,a.hitAge))*(1-ramp(-.75,.05,s))*(1-ramp(-.46,.3,strand+.7*lump))
      const spume=ramp(-.31,-.016,carried)*(1-ramp(.0,.63,carried))
      const edgeFilm=ramp(-.072,.09,s+.75)*ramp(.041,.136,wash)
      heightY+=wash*(1+wrack*1.26)+roller*(.35+.115*lump+1.19*wrack+.086*spume)+retreat*(.056+.65*wrack)-
        // The lip rides just above the bowl, clear of its coarser chords.
        a.dent*(1-.2*film)*bell((carried+a.ahead)/(.2+.21*a.height))
      velocity+=roller*2.4+a.wash*ramp(-2.39,-.21,s)-.76*retreat
      density+=roller*(1.46+.47*xz+.28*a.pore)*clot+trail*(.51+.51*xz+.21*a.pore)*raft+
        retreat*(.24+.49*xz)+edgeFilm*(.17+.42*a.airStrip+.29*xz)
    }
    out.chart=mix(mt,worldZ-a.front-a.travel,a.drain)
    out.x=x;out.z=worldZ;out.y=level+heightY;out.foam=Math.max(sat(density),.94*spent)
    // Resolved vertical fall of the sheet relative to the carrier.
    // Its terminal velocity matches the source used by the impact fan.
    out.vy=-g*a.hit.duration*a.flight*film*(1-a.roll)
    out.velocity=velocity;out.lip=film;out.rest=z
    return out
  }
  // Recover every water/air interval in a vertical probe. Samples track the
  // same strip drawn by the vertex pass. Ascending intersections alternate
  // water, air, water, air when a tip has overtaken the trough.
  const scanLine={},scanState={},cursor={}
  function intersections(x,z,t,out=[],surface,y=Infinity) {
    if(!Number.isFinite(x)||!Number.isFinite(z))throw RangeError('Invalid surf probe')
    const line=transect(x,scanLine),a=prepare(line,t,scanState)
    out.length=0
    const h=Math.max(.02,a.height)
    const s0=a.front-3.61*h,hi=a.front+3.61*h
    if(!(a.gain>0)||z<=s0||z>=hi){
      const p=point(a,z,cursor)
      if(surface){surface.vz=p.velocity;surface.vx=-p.velocity*obliquity;surface.vy=p.vy;surface.foam=p.foam;surface.torn=p.torn}
      out.push(p.y)
      return out
    }
    let z0=s0,prev=s0,chosen=-Infinity
    for(let i=1;i<=128;i++){
      const s=i===128?hi:mix(s0,hi,i/128)
      const end=worldZAt(a,s)
      if((z0<=z&&z<end)||(end<=z&&z<z0)){
        // Refine in material space using only z(s), then evaluate full point() at the root.
        let l=prev,r=s,left=z0,right=end,root=l
        for(let j=0;j<4;j++){
          root=mix(l,r,Math.min(.94,Math.max(.06,(z-left)/(right-left))))
          const mid=worldZAt(a,root)
          if(Math.abs(mid-z)<.00001)break
          if((left<=z)===(mid<=z)){l=root;left=mid}
          else{r=root;right=mid}
        }
        const hit=point(a,root,cursor)
        out.push(hit.y)
        // Prefer the roof of the interval containing the point. In air
        // above the wave (or for a surface query), retain the highest hit.
        if(surface&&(chosen<=y?hit.y>chosen:hit.y>y&&hit.y<chosen)){
          chosen=hit.y
          surface.vz=hit.velocity;surface.vx=-hit.velocity*obliquity;surface.vy=hit.vy;surface.foam=hit.foam;surface.torn=hit.torn
        }
      }
      prev=s;z0=end
    }
    return out.sort((a,b)=>a-b)
  }
  const hits=[]
  function columnAt(x,y,z,t,out={}){
    out.vx=out.vy=out.vz=out.foam=0
    const crossings=intersections(x,z,t,hits,out,y)
    const bed=out.bed=bottom(x,z)
    out.height=crossings.at(-1)??level
    out.floor=bed;out.ceiling=Infinity;out.wet=false
    out.layers=Math.ceil(crossings.length/2)
    let gap=Infinity
    // Descend in pairs from dry sky. The underside of a curling lip
    // limits displacement without turning the hollow below it into rock.
    for(let i=crossings.length-1;i>=0;i-=2){
      const top=crossings[i],floor=i?Math.max(bed,crossings[i-1]):bed
      if(i===crossings.length-1)out.floor=floor
      if(top<=floor)continue
      gap=Math.min(gap,Math.abs(y-top))
      if(i)gap=Math.min(gap,Math.abs(y-floor))
      if(y>=floor&&y<top){
        out.wet=true;out.ceiling=top;out.floor=floor
        break
      }
      if(y<floor)out.ceiling=floor
    }
    out.medium=out.wet?'water':y<bed?'ground':'air'
    out.gap=out.wet?-gap:gap
    return out
  }
  const maxEvents=65536
  function events(x,from,to,emit){
    if(![x,from,to].every(Number.isFinite)||to<from||typeof emit!=='function')throw RangeError('Invalid surf interval')
    const line=transect(x)
    const first=1+previousAt(line,from),last=previousAt(line,to)
    if(!Number.isSafeInteger(first)||!Number.isSafeInteger(last)||last-first+1>maxEvents)
      throw RangeError('Surf interval too large')
    for(let id=first;id<=last;id++){
      const event=impact(line,id)
      if(event.energy>0)emit(event)
    }
  }
  return {cacheLaunch,transect,prepare,point,impact,clump,plume,froth,arrivalAt,previousAt,intersections,columnAt,events,level,shore,period,length,height,speed,bottom,
    grid:{resolution,section,rail,contactDrop,contactZ,noise:noise.lattice}}
}
