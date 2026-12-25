// A heavy fall into the sea: a ring-shaped wave packet that runs outward and
// a collar of white water around the place. Closed form in time, one source
// for the host and for both shader languages.


export const burstSlots=3
export const burstKeys=Array.from({length:burstSlots},(_,i)=>['burstA'+i,'burstB'+i]).flat()
// a: x, z, age, height. b: speed, wave length, foam radius, energy left.
const source=`
fn seaBurst(p:vec2f,a:vec4f,b:vec4f)->vec4f{
  let d:vec2f=p-a.xy;
  let r:f32=max(.01,length(d));
  let s:f32=a.z;
  let u:f32=r-b.x*s;
  var w:f32=.62*b.y;
  if(u<0.){w=b.y*(1.3+.045*s);}
  let k:f32=6.2831853/b.y;
  let thin:f32=b.w*a.w/sqrt(1.+r/b.y)*exp(-u*u/(w*w));
  let o:f32=clamp(r/(.9*b.y),0.,1.);
  let wave:f32=thin*o*o*(3.-2.*o);
  let swell:f32=thin*6.*o*(1.-o)/(.9*b.y)-.5*wave/(b.y+r);
  let crest:f32=cos(k*u);
  let reach:f32=.42*b.y;
  let dome:f32=-a.w*1.5*exp(-.5*s)*sin(1.45*s)*exp(-r*r/(reach*reach));
  let slope:f32=swell*crest+wave*(-2.*u/(w*w)*crest-k*sin(k*u))-2.*r/(reach*reach)*dome;
  let collar:f32=b.z*(1.-exp(-.42*s));
  let disc:f32=(1.-smoothstep(.35*collar,collar+.01,r))*smoothstep(.0,.5,s)*exp(-s*.034);
  let ring:f32=exp(-u*u/(w*w))*max(.0,crest)*exp(-.3*s)*min(1.,.3*a.w);
  return vec4f(wave*crest+dome,slope*d.x/r,slope*d.y/r,max(disc,ring)*step(.0001,a.w));
}`
const sum=burstKeys.filter((_,i)=>i%2===0).map((a,i)=>`seaBurst(p,${a},burstB${i})`).join('+')
export const burstHelpers=source+`
fn seaBursts(p:vec2f,${burstKeys.map(k=>k+':vec4f').join(',')})->vec4f{return ${sum};}
`


const step=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
/** Host twin of the shader: height, slopes and foam of one burst. */
export function burstAt(x,z,a,b,out={}){
  const dx=x-a.x,dz=z-a.y,r=Math.max(.01,Math.hypot(dx,dz)),s=a.z,u=r-b.x*s
  const w=u<0?b.y*(1.3+.045*s):.62*b.y,k=6.2831853/b.y
  const bell=Math.exp(-u*u/(w*w)),crest=Math.cos(k*u)
  const thin=b.w*a.w/Math.sqrt(1+r/b.y)*bell,o=Math.min(1,r/(.9*b.y)),wave=thin*o*o*(3-2*o)
  const swell=thin*6*o*(1-o)/(.9*b.y)-.5*wave/(b.y+r)
  const reach=.42*b.y,dome=-a.w*1.5*Math.exp(-.5*s)*Math.sin(1.45*s)*Math.exp(-r*r/(reach*reach))
  const slope=swell*crest+wave*(-2*u/(w*w)*crest-k*Math.sin(k*u))-2*r/(reach*reach)*dome
  const collar=b.z*(1-Math.exp(-.42*s))
  out.height=wave*crest+dome;out.dx=slope*dx/r;out.dz=slope*dz/r
  out.foam=a.w>.0001?Math.max((1-step(.35*collar,collar+.01,r))*step(0,.5,s)*Math.exp(-s*.034),bell*Math.max(0,crest)*Math.exp(-.3*s)*Math.min(1,.3*a.w)):0
  return out
}
const life=100
/** Keeps the list of bursts and fills the shader slots for a given time. */
export function createBursts(slots){
  const list=[],live=[],q={}
  function add({x=0,z=0,at=0,height=2,length=40,speed=9,foam=45}={}){
    if(![x,z,at,height,length,speed,foam].every(Number.isFinite)||height<0||height>20||length<=0||speed<=0||foam<0)
      throw RangeError('Invalid sea burst')
    const b={x,z,at,height,length,speed,foam}
    list.push(b);list.sort((a,b)=>b.at-a.at)
    return ()=>{const i=list.indexOf(b);if(i>=0)list.splice(i,1)}
  }
  // The newest ones win. Nothing is kept from the last call.
  function update(t,ox=0,oz=0){
    live.length=0
    for(const b of list)if(live.length<burstSlots&&t>=b.at&&t<b.at+life)live.push(b)
    for(let i=0;i<burstSlots;i++){
      const b=live[i],[a,c]=slots[i]
      if(!b){a.set(0,0,0,0);c.set(1,1,0,0);continue}
      const s=t-b.at
      a.set(b.x-ox,b.z-oz,s,b.height)
      c.set(b.speed,b.length,b.foam,step(0,2.4,s)*Math.exp(-s*.028)*(1-step(.8*life,life,s)))
    }
  }
  function sample(x,z,out){
    out.height=out.dx=out.dz=out.foam=0
    for(let i=0;i<live.length;i++){
      burstAt(x,z,...slots[i],q)
      out.height+=q.height;out.dx+=q.dx;out.dz+=q.dz;out.foam+=q.foam
    }
    return out
  }
  return {add,update,sample,clear(){list.length=live.length=0},get live(){return live.length}}
}
