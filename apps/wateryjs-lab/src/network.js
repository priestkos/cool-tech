import { maxWaterBodies, patchHeight, waterBodies } from './bodies.js'

// Reservoirs are prisms in metres, with a bed parallel to the free surface.
// A host can further clip the visible column against its terrain. area is the
// effective storage area (including any unseen part of the reservoir).
const hz=60, dt=1/hz, epsilon=1e-10, historyLength=8*hz+2
const finite=Number.isFinite
const zero=[0,0]
const rate=f=>typeof f==='function'||finite(f)
function check(ok,message){if(!ok)throw new RangeError(message)}
function body(def,index) {
  const {id,floor,level,area,source=0,bed,section,direction}=def
  const p=waterBodies([def])[0]
  const a=area??(p.ellipse?Math.PI:4)/(p.rx*p.rz)
  check(typeof id==='string'&&id&&finite(level)&&finite(floor)&&level>=floor&&a>0&&finite(a)
    &&finite((level-floor)*a)&&rate(source)&&(!bed||typeof bed==='function'),'Invalid water reservoir')
  const dx=Math.abs(p.cos)/p.rx+Math.abs(p.sin)/p.rz,dz=Math.abs(p.sin)/p.rx+Math.abs(p.cos)/p.rz
  const d=direction?.length===2?Math.hypot(...direction):0
  if(direction||section!=null)check(d>0&&finite(d)&&section>0&&finite(section),'Expected flow direction and channel width')
  return Object.assign(p,{index,a,source,bed,section,floor,initial:(level-floor)*a,
    ux:d?direction[0]/d:0,uz:d?direction[1]/d:0,baseX:p.vx,baseZ:p.vz,
    x0:p.cx-dx,x1:p.cx+dx,z0:p.cz-dz,z1:p.cz+dz,relief:dx*Math.abs(p.sx)+dz*Math.abs(p.sz),
    volume:0,added:0,demand:0,inflow:0,outflow:0,scale:1,depth:0,outlets:[]})
}
function link(def,lookup){
  const {id,from,to,delay=0,sill,width=1,coefficient=.41,rate:q,spillway,stations=48}=def
  const a=lookup(from),b=lookup(to)
  check(typeof id==='string'&&id&&a!==b&&finite(delay)&&delay>=0&&delay<=600&&finite(width)&&width>0
    &&finite(coefficient)&&coefficient>0&&(q===undefined||rate(q)&&!(q<0)),'Invalid water connection')
  const crest=sill??a.floor
  check(finite(crest)&&crest>=a.floor,'Outlet below reservoir floor')
  const steps=delay*hz,lag=Math.floor(steps)
  let route=null
  if(spillway){
    check(typeof spillway.route==='function'&&delay===0&&q===undefined&&Number.isInteger(stations)&&stations>=4&&stations<=512,'Invalid spillway link')
    route=spillway.route(stations)
    a.history??=new Float64Array(historyLength)
    b.history??=new Float64Array(historyLength)
  }
  return {id,a,b,crest,lag,fraction:steps-lag,amount:0,flow:0,arrival:0,inFlight:0,
    rate:q,route,k:coefficient*width*Math.sqrt(2*9.81),queue:new Float64Array(route?historyLength:lag+2)}
}
function deposit(buf,tick,lag,fraction,amount){
  const n=buf.length
  buf[(tick+lag)%n]+=amount*(1-fraction)
  buf[(tick+lag+1)%n]+=amount*fraction
}

// Build once. Depth-first threading skips whole subtrees without allocating
// candidates during buoyancy queries, even at large world coordinates.
function indexTree(items){
  const nodes=[]
  function build(list) {
    const n={x0:Infinity,z0:Infinity,x1:-Infinity,z1:-Infinity,after:0,body:null}
    for(const p of list){
      n.x0=Math.min(n.x0,p.x0);n.x1=Math.max(n.x1,p.x1)
      n.z0=Math.min(n.z0,p.z0);n.z1=Math.max(n.z1,p.z1)
    }
    nodes.push(n)
    if(list.length===1)n.body=list[0]
    else{
      const k=n.x1-n.x0>n.z1-n.z0?'cx':'cz'
      list.sort((a,b)=>a[k]-b[k])
      const at=list.length>>1
      build(list.slice(0,at));build(list.slice(at))
    }
    n.after=nodes.length
  }
  build(items.slice())
  return nodes
}

function visible(n,planes,ox,oz){
  if(!planes)return true
  const p=n.body
  // Only test bounded leaves. The range test handles entire subtrees.
  if(!p)return true
  for(const plane of planes){
    const {x,y,z}=plane.normal
    if(x*((x<0?n.x0:n.x1)-ox)+z*((z<0?n.z0:n.z1)-oz)+y*p.offset+Math.abs(y)*p.relief+plane.constant<-.01)return false
  }
  return true
}

/**
 * Directed, conservative water exchange. All times are absolute seconds.
 * Sources are signed m³/s. Ports may use a free/drowned weir, or a supplied
 * non-negative discharge. Transit stores water between release and arrival.
 * No camera, world-origin shift or level-of-detail change advances the clock.
 */
export function createWaterNetwork({bodies,links=[],start=0,maxSteps=36000}={}){
  check(Array.isArray(bodies)&&bodies.length>0&&Array.isArray(links)&&finite(start)&&Number.isSafeInteger(maxSteps)&&maxSteps>0,'Invalid water network')
  const cells=bodies.map(body), byId=new Map(cells.map(p=>[p.id,p]))
  const lookup=id=>{const p=byId.get(id);check(p,'Unknown reservoir '+id);return p}
  const edges=links.map(e=>link(e,lookup)),byKey=new Map(edges.map(e=>[e.id,e]))
  check(byId.size===cells.length&&byKey.size===edges.length,'Duplicate water id')
  // The upstream extension of a local fall is visual overlap. The
  // supplying reach owns its actual bed, velocity and any air below it.
  const inlets=new Map()
  for(let i=0;i<links.length;i++){
    const spill=links[i].spillway
    if(!spill)continue
    if(!inlets.has(spill))inlets.set(spill,[])
    inlets.get(spill).push(edges[i].a)
  }
  function supplies(spill,x,z){
    const reaches=inlets.get(spill)
    if(reaches)for(const p of reaches)if(finite(patchHeight(p,x,z)))return true
    return false
  }
  for(const e of edges)e.a.outlets.push(e)
  for(const p of cells)p.outlets.sort((a,b)=>b.crest-a.crest)
  const nodes=indexTree(cells)
  const initial=cells.reduce((a,p)=>a+p.initial,0)
  let tick=0,supplied=0,drained=0,revision=0
  function update(p){
    p.depth=p.volume/p.a;p.offset=p.floor+p.depth
    const through=p.inflow&&p.outflow ? .5*(p.inflow+p.outflow):p.inflow+p.outflow
    const u=p.section&&p.depth>epsilon?Math.min(18,through/(p.section*Math.max(.015,p.depth))):0
    p.vx=p.baseX+p.ux*u;p.vz=p.baseZ+p.uz*u
    // Surface material rate: filling plus travel along a sloping reach.
    p.vy=(p.inflow-p.outflow)/p.a+p.vx*p.sx+p.vz*p.sz
  }
  function reset(){
    tick=0;supplied=drained=0;revision++
    for(const p of cells){p.volume=p.initial;p.inflow=p.outflow=0;update(p);p.history?.fill(p.offset)}
    for(const e of edges){e.arrival=e.flow=e.inFlight=0;e.queue.fill(0)}
  }
  function step(){
    const t=start+tick*dt
    // Evaluate every port against one snapshot. Invalid host input must
    // be rejected before any queued packet moves or ledger is committed.
    for(const p of cells){
      const f=typeof p.source==='function'?p.source(t,p.offset):p.source
      check(finite(f),'Non-finite source discharge')
      p.added=f*dt;p.demand=Math.max(0,-p.added)
    }
    for(const e of edges){
      const a=e.a.offset,b=e.b.offset,h=Math.max(0,a-Math.max(b,e.crest))
      const q=e.route?e.route.sample(t,a,b):e.rate===undefined?e.k*(a>e.crest?a-e.crest:0)*Math.sqrt(h):
        typeof e.rate==='function'?e.rate(t,a,b):e.rate
      check(q>=0&&finite(q),'Invalid outlet discharge')
      e.amount=a>e.crest?q*dt:0
      if(!e.route&&e.rate===undefined&&h>0){
        // Do not overshoot hydrostatic equilibrium for a wide, short weir.
        e.amount=Math.min(e.amount,h/(1/e.a.a+(b>e.crest?1/e.b.a:0)))
      }
    }
    // Proportional donor limiting makes simultaneous outlets independent of
    // iteration order. Newly received water cannot leave in this same step.
    for(const p of cells){
      let total=0
      p.scale=1
      // Higher outlets compete for only the volume above their sill.
      for(let i=0;i<p.outlets.length;){
        const first=i,crest=p.outlets[i].crest
        let demand=0
        do{demand+=p.outlets[i++].amount}while(i<p.outlets.length&&p.outlets[i].crest===crest)
        const available=Math.max(0,(p.offset-crest)*p.a-total)
        if(crest>p.floor&&demand>available){
          for(let j=first;j<i;j++)p.outlets[j].amount*=available/demand
          demand=available
        }
        total+=demand
      }
      total+=p.demand
      if(total>p.volume)p.scale=Math.min(p.scale,p.volume/total)
      const dv=p.added<0?p.added*p.scale:p.added
      p.volume+=dv
      if(dv>=0)supplied+=dv
      else drained-=dv
      p.inflow=Math.max(0,dv*hz);p.outflow=Math.max(0,-dv*hz)
    }
    for(const e of edges){
      const amount=e.amount*e.a.scale,buf=e.queue,n=buf.length
      e.a.volume-=amount;e.flow=amount*hz;e.a.outflow+=e.flow
      if(e.route&&amount>0){
        const {weights,flight}=e.route
        for(let i=0;i<weights.length;i++){
          const d=flight[i]*hz,steps=Math.floor(d)
          deposit(buf,tick,steps,d-steps,amount*weights[i])
        }
      }else deposit(buf,tick,e.lag,e.fraction,amount)
      const arrive=buf[tick%n]
      buf[tick%n]=0;e.inFlight+=amount-arrive
      e.b.volume+=arrive;e.arrival=arrive*hz;e.b.inflow+=e.arrival
    }
    for(const p of cells){
      p.volume=Math.max(0,p.volume);update(p)
      if(p.history)p.history[(tick+1)%historyLength]=p.offset
    }
    tick++;revision++
  }
  function advance(seconds){
    check(finite(seconds),'Expected finite water clock')
    const target=Math.max(0,Math.floor((seconds-start)*hz+1e-7))
    check(Number.isSafeInteger(target)&&target-(target<tick?0:tick)<=maxSteps,'Advance the water network in smaller intervals or set its start time')
    if(target<tick)reset()
    while(tick<target)step()
    return start+tick*dt
  }
  function level(id,t=start+tick*dt){
    const p=lookup(id)
    if(!p.history)return p.offset
    const at=Math.min(tick,Math.max(0,tick-historyLength+1,(t-start)*hz))
    const i=Math.floor(at),f=at-i
    return p.history[i%historyLength]*(1-f)+p.history[(i+1)%historyLength]*f
  }
  function state(id,out={}){
    const p=lookup(id)
    out.id=p.id;out.level=p.offset;out.volume=p.volume;out.depth=p.depth
    out.inflow=p.inflow;out.outflow=p.outflow;out.vx=p.vx;out.vy=p.vy;out.vz=p.vz
    return out
  }
  function port(id,out={}){
    const e=byKey.get(id)
    check(e,'Unknown water connection '+id)
    out.id=id;out.flow=e.flow;out.arrival=e.arrival;out.inFlight=e.inFlight
    out.upstream=e.a.offset;out.downstream=e.b.offset
    return out
  }
  function query(x,z,out={},y=Infinity){
    check(finite(x)&&finite(z)&&(finite(y)||y===Infinity),'Invalid water position')
    // Without y use the highest layer. At altitude y favour a containing
    // volume, then the closest accessible surface. Never fill air gaps.
    let chosen=null,height=-Infinity,floor=-Infinity,wet=false,layers=0,best=Infinity,next=Infinity,bed=Infinity
    for(let i=0;i<nodes.length;){
      const n=nodes[i++]
      if(x<n.x0||x>n.x1||z<n.z0||z>n.z1){i=n.after;continue}
      const p=n.body
      if(!p||p.depth<=epsilon)continue
      const h=patchHeight(p,x,z)
      if(!finite(h))continue
      const bottom=p.bed?Math.max(h-p.depth,p.bed(x,z)):h-p.depth
      if(!(h>bottom))continue
      layers++
      bed=Math.min(bed,bottom)
      if(y<bottom)next=Math.min(next,bottom)
      const inside=y>=bottom&&y<h, distance=y===Infinity?-h:Math.abs(h-y)
      if(chosen&&((wet&&!inside)||(wet===inside&&distance>=best)))continue
      chosen=p;height=h;floor=bottom;best=distance;wet=inside
    }
    out.body=chosen?.index??-1;out.bodyId=chosen?.id??null;out.valid=!!chosen
    out.height=out.level=height;out.floor=floor;out.depth=chosen?height-floor:0
    out.bed=chosen?bed:-Infinity
    out.wet=y===Infinity?!!chosen:wet;out.layers=layers;out.ceiling=wet?height:next
    out.medium=out.wet?'water':'air'
    out.sx=chosen?.sx??0;out.sz=chosen?.sz??0
    out.vx=chosen?.vx??0;out.vy=chosen?.vy??0;out.vz=chosen?.vz??0
    return out
  }
  // Persistent per-view selection. Sort at most four records. Keep the
  // current medium first and prefer a visible neighbour by a small margin.
  function createView(){
    const patches=[],keys=[],scores=new Float64Array(maxWaterBodies)
    const candidates=new Array(maxWaterBodies),slots=Array.from({length:maxWaterBodies},()=>({}))
    const probe={}
    let dropped=0
    function select(x,y,z,{origin=zero,planes,far=Infinity}={}){
      check([x,y,z,origin[0],origin[1]].every(finite)&&far>0,'Invalid view')
      const ox=origin[0],oz=origin[1],cx=x+ox,cz=z+oz
      query(cx,cz,probe,y)
      const active=probe.body
      let count=0,total=0
      for(let i=0;i<nodes.length;){
        const n=nodes[i++],dx=Math.max(n.x0-cx,0,cx-n.x1),dz=Math.max(n.z0-cz,0,cz-n.z1)
        const d2=dx*dx+dz*dz
        if(d2>far*far){i=n.after;continue}
        const p=n.body
        if(!p||p.depth<=epsilon||(p.index!==active&&!visible(n,planes,ox,oz)))continue
        const score=p.index===active?-1:(d2+Math.max(0,Math.abs(y-p.offset)-p.relief)**2+.04)*(keys.includes(p.id) ? .81:1)
        total++
        let at=count
        while(at>0&&(scores[at-1]>score||(scores[at-1]===score&&candidates[at-1].index>p.index))){
          if(at<maxWaterBodies){scores[at]=scores[at-1];candidates[at]=candidates[at-1]}
          at--
        }
        if(at>=maxWaterBodies)continue
        candidates[at]=p;scores[at]=score
        if(count<maxWaterBodies)count++
      }
      patches.length=keys.length=count;dropped=total-count
      for(let i=0;i<count;i++){
        const p=candidates[i],b=slots[i]
        b.cx=p.cx-ox;b.cz=p.cz-oz;b.rx=p.rx;b.rz=p.rz
        b.offset=p.offset;b.sx=p.sx;b.sz=p.sz;b.ellipse=p.ellipse;b.cos=p.cos;b.sin=p.sin
        b.id=p.id;b.index=p.index;b.vx=p.vx;b.vz=p.vz;b.depth=p.depth
        patches[i]=b;keys[i]=p.id
      }
      return patches
    }
    return {select,get dropped(){return dropped},get ids(){return keys.slice()}}
  }
  reset()
  return {advance,reset,query,port,state,level,createView,supplies,
    get time(){return start+tick*dt},get revision(){return revision},
    get stats(){
      let volume=0,inFlight=0
      for(const p of cells)volume+=p.volume
      for(const e of edges)inFlight+=e.inFlight
      return {bodies:cells.length,links:edges.length,tick,time:start+tick*dt,volume,inFlight,initial,supplied,drained,
        residual:volume+inFlight+drained-initial-supplied}
    }}
}
