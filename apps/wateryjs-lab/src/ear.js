// Distances in world metres. The broad phase uses two axes, the falloff and
// the ear direction use all three (including steep reaches on a small globe).
const cell=24;
const radii=[21,16,24];
const clamp=x=>Math.min(1,Math.max(0,x));
const key=(x,z)=>x*65536+z;
const kindIndex={pond:0,moat:0,brook:1,channel:1,river:2};
const still=Object.freeze([0,0,0,0,0,0]);
export function createWaterField(){
 const grid=new Map();
 const peaks=new Float64Array(3),weights=new Float64Array(3),pan=new Float64Array(3);
 const stats={sites:0,skipped:0,jets:0,types:{}};
 function add(kind,x,y,z,gain,range){
   const lane=kindIndex[kind];
   if(lane===undefined||!Number.isFinite(x+y+z+gain)||gain<=0)return;
   const h=key(Math.floor(x/cell),Math.floor(z/cell));
   let list=grid.get(h);
   if(!list)grid.set(h,list=[]);
   const length=range??radii[lane];
   list.push({x,y,z,gain,lane,r2:length*length});
   stats.sites++;stats.types[kind]=(stats.types[kind]??0)+1;
 }
 function include(g,kind,rows){
   const {position:p,uferFlow:q,brookCover}=g.attributes;
   if(!q||!p||kindIndex[kind]===undefined)return;
   // Only the thin wet shoreline emits lapping. Vertices of the large grid
   // outside the actual moat have a negative signed margin.
   if(kind==='pond'||kind==='moat'){
     const used=new Set();
     for(let i=0;i<p.count;i++){
       const margin=q.getZ(i);
       if(margin<-.001||margin>(kind==='pond'?.32:.68))continue;
       const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
       const id=key(Math.round(x/1.36),Math.round(z/1.36));
       if(used.has(id))continue;
       used.add(id);
       add(kind,x,y,z,(kind==='pond'?1:.45)*(1-.58*clamp(q.getW(i))));
     }
     return;
   }
   const count=Math.min(p.count,2*rows||p.count);
   for(let i=0;i+1<count;i+=2){
     if(kind==='channel'&&brookCover?.getX(i)>.001){stats.skipped++;continue;}
     // The final clipped edge at a confluence can cover part of the pond.
     // Use just the two banks of the tributary and ignore its triangular fan.
     const a=q.getY(i),b=q.getY(i+1),half=q.getZ(i);
     if(b-a<.0001)continue;
     for(let j=0;j<2;j++){
       const t=clamp(((j?1:-1)*Math.max(0,half-.33)-a)/(b-a));
       const x=p.getX(i)*(1-t)+p.getX(i+1)*t;
       const y=p.getY(i)*(1-t)+p.getY(i+1)*t;
       const z=p.getZ(i)*(1-t)+p.getZ(i+1)*t;
       const cover=q.getW(i+j);
       add(kind,x,y,z,kind==='channel'?.79:.86-.26*clamp(cover));
       if(half<=.33)break;
     }
   }
 }
 function jets(sources){
   for(const {p,energy,kind,fall} of sources){
     if(!kindIndex[kind]||!p||!(energy>0))continue;
     // A short, brighter envelope at a stone or a vaulted outlet. Keep
     // the contribution on the parent bus so dense stones never stack.
     add(kind,p.x,p.y,p.z,.8+.47*clamp(energy)+.17*clamp(fall-1),9);
     stats.jets++;
   }
 }
 function listen(p,right,out){
   if(!p||!Number.isFinite(p.x+p.y+p.z))return still;
   peaks.fill(0);weights.fill(0);pan.fill(0);
   const X=Math.floor(p.x/cell),Z=Math.floor(p.z/cell);
   const a=right?.[0]??1,b=right?.[1]??0,c=right?.[2]??0;
   for(let i=X-1;i<=X+1;i++)for(let j=Z-1;j<=Z+1;j++){
     const list=grid.get(key(i,j));
     if(!list)continue;
     for(let k=0;k<list.length;k++){
       const s=list[k],dx=s.x-p.x,dy=s.y-p.y,dz=s.z-p.z;
       const d2=dx*dx+dy*dy+dz*dz;
       if(d2>=s.r2)continue;
       const lane=s.lane;
       const v=s.gain*(1-d2/s.r2)**2/Math.sqrt(1+.077*d2);
       peaks[lane]=Math.max(peaks[lane],v);
       // Blend directions as the listener passes a bend, instead of
       // snapping between the two nearest source points.
       const w=v*v;
       weights[lane]+=w;
       pan[lane]+=w*(dx*a+dy*b+dz*c)/Math.sqrt(1+d2);
     }
   }
   if(!peaks[0]&&!peaks[1]&&!peaks[2])return still;
   const row=out??new Float32Array(6);
   for(let k=0;k<3;k++){
     row[k*2]=peaks[k];
     row[k*2+1]=weights[k]>.0000001?.83*pan[k]/weights[k]:0;
   }
   return row;
 }
 return {include,jets,listen,stats,add};
}

// Keep listener state separate from drawing. A stereo rig or minimap can
// render the same tick many times, but only one listener consumes cues.
export function createWaterListener({water,sound,field,occlusion,range=16,limit=6}={}){
  if(!(range>0&&Number.isFinite(range))||!Number.isInteger(limit)||limit<1||limit>32||
    occlusion!=null&&typeof occlusion!=='function')throw RangeError('Invalid listener')
  const ear={x:0,y:0,z:0},right=[1,0,0],medium={},channels=new Float32Array(6)
  const mix={current:0,pan:0,submerged:0},near=[]
  const sent=new Set(),recent=Array(128)
  let cursor=0,time=-Infinity,total=0
  function reset(){
    sent.clear();recent.fill(undefined);near.length=0
    cursor=0;time=-Infinity
  }
  function hear(event){
    if(!sound||sent.has(event.id)||near.some(e=>e.id===event.id))return false
    const dx=event.x-ear.x,dy=event.y-ear.y,dz=event.z-ear.z
    const d2=dx*dx+dy*dy+dz*dz
    if(!Number.isFinite(d2)||!Number.isFinite(event.strength)||d2>=range*range)return false
    const cover=occlusion?clamp(occlusion(ear,event)):0
    const strength=clamp(event.strength*(1-.82*cover)*(1-d2/(range*range))**2/Math.sqrt(1+.15*d2))
    if(!(strength>.002))return false
    const pan=.86*(dx*right[0]+dy*right[1]+dz*right[2])/Math.sqrt(.32+d2)
    if(near.length===limit&&strength<=near[near.length-1].strength)return false
    near.push({id:event.id,strength,kind:event.kind,pan})
    near.sort((a,b)=>b.strength-a.strength)
    if(near.length>limit)near.length=limit
    return true
  }
  function flush(){
    if(!sound){near.length=0;return}
    for(const cue of near){
      sound.disturb(cue.strength,cue.pan,cue.kind)
      sent.delete(recent[cursor]);sent.add(cue.id)
      recent[cursor]=cue.id;cursor=(cursor+1)%recent.length
      total++
    }
    near.length=0
  }
  function listen(p,t,axis,base=.18){
    if(![p.x,p.y,p.z,t,base].every(Number.isFinite))throw RangeError('Invalid listener pose')
    if(t<time)reset()
    time=t
    ear.x=p.x;ear.y=p.y;ear.z=p.z
    const x=axis?.[0]??1,y=axis?.[1]??0,z=axis?.[2]??0,n=Math.hypot(x,y,z)
    if(!(n>0&&Number.isFinite(n)))throw RangeError('Invalid ear direction')
    right[0]=x/n;right[1]=y/n;right[2]=z/n
    if(water?.columnAt){
      const m=water.columnAt(p.x,p.y,p.z,t,medium)
      const d=m.wet?m.ceiling-p.y:m.layers===1&&m.height<=p.y?m.height-p.y:-1
      const k=clamp((d+.044)/.092)
      mix.submerged=k*k*(3-2*k)
    }
    mix.current=clamp(base);mix.pan=0
    if(field){
      const q=field.listen(ear,right,channels)
      const a=q[0]*.15,b=q[2]*.74,c=q[4]*.94
      mix.current=clamp(base+Math.max(a,b,c))
      mix.pan=(a*q[1]+b*q[3]+c*q[5])/Math.max(.001,base+a+b+c)
    }
    sound?.set(mix)
    return mix
  }
  return {listen,hear,flush,reset,connect(sink){sound=sink;near.length=0},
    get stats(){return {total,pending:near.length,time,...mix}}}
}
