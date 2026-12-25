// GPU twin of the W04 cascade in plunge.js. One texel pair per vertex:
// even = (x, y, z, foam), odd = (material, signed wet margin, 0, 0).
// clock = (t, 2*columns, rows, tail(t)). Custom headAt/tailAt stay on the CPU.
import {gridProgram} from './sheet-grid.js'
import {lit} from './offshore/dialect.js'

// Shared with the CPU twin. Arrivals are kept every `step` seconds, four
// ages per texel, below the landing line. Then one texel with the fraction
// of the running step, and a row of packets (x, z, age, strength).
export const poolMemory={step:.08,ages:40,life:1.7,speed:.62}
const OFFSET={low:-.196,normal:0,high:.122}

// Upstream head, specialised per flow state. The cycle repeats every 16 s.
export function headSource(stage,flow){
  if(flow!=='cycle')return `
fn plungeHead(time:f32)->f32{return ${lit(stage+OFFSET[flow])};}`
  return `
fn plungeHead(time:f32)->f32{
  let t:f32=time-16.*floor(time/16.);
  return ${lit(stage-.187)}+.293*(smoothstep(.42,1.22,t)-smoothstep(2.45,3.8,t))+.187*(smoothstep(4.6,6.8,t)-smoothstep(12.1,15.2,t));
}`
}

// Hydraulic jump surface over the pool rest matrix.
function poolBody(local,start,lanes,width,frost){
  const {step,ages,life,speed}=poolMemory
  return `
  let o:vec4f=LOAD(control,i,0);
  let r:vec4f=LOAD(rail,i,id.y);
  let v:f32=f32(id.y)/(clock.z-1.);
  let z:f32=${lit(start)}-.25+v*3.53${local?'':'+v*v*v*v*v*v*12.3'};
  let x:f32=r.x;
  let d:f32=z-o.x;
  let rel:f32=z-o.w;
  if(id.x!=2*i){return vec4f(.78+.12*clamp(rel*.63,.0,1.),1.,.0,.0);}
  // Deep inside a bank. No visible triangle uses this vertex.
  if(r.y<.0){return vec4f(x,clock.w,z,.0);}
  let lowWave:f32=plungeNoise(vec2f(1.45*x+.45*r.z+.28*t,1.75*z-1.62*t),grain);
  let boil:f32=plungeNoise(vec2f(x*3.2+lowWave*.51+.53*r.z,z*3.1-3.*t),grain);
  let run:f32=max(.0,rel);
  let tau:f32=min(3.,run*(1.15+.35*run));
  let span:f32=clock.y*.5-1.;
  let lane:f32=(((f32(i)/span-.5)*1.34+(.1*r.z+.05*lowWave)*smoothstep(.0,.9,run)*${lit(1/width)})/(1.+.1*run)+.5)*span;
  let lead:f32=1.-LOAD(control,0,${ages/4+1}).x;
  let fresh:f32=plungeRecall(lane,lead,span,control);
  let stock:f32=plungeRecall(lane,min(${lit(ages-1.001)},lead+tau*${lit(1/step)}),span,control);
  let born:f32=t-tau;
  let tear:f32=plungeNoise(vec2f(4.6*x+.6*r.z,2.6*born),grain);
  let shred:f32=plungeNoise(vec2f(9.*x,5.1*born+3.),grain);
  // Three unequal boils, tabulated per column beside the running step.
  let heap:f32=LOAD(control,i,${ages/4+1}).y;
  // Around the landing line the pool is all air, thinner between the boils.
  // It stands proud of a still surface that may share this place.
  let collar:f32=plungeBell((d-.05-.12*heap)*(6.4-1.6*heap))*smoothstep(.01,.2,o.y)*(.5+.5*heap);
  let crest:f32=plungeBell((d-.07-.16*heap-.07*lowWave-.07*r.z)*4.6)*sqrt(o.y);
  // Bubble trail resurfacing downstream of the older impact line.
  let trail:f32=smoothstep(.0,.28,rel)*exp(-1.72*max(.0,rel-.29))*o.z;
  let sheet:f32=plungeBell(d*7.26)*o.y;
  var lift:f32=.0;
  var spume:f32=.0;
  for(var e:i32=0;e<${3*lanes};e=e+1){
    let hit:vec4f=LOAD(control,e,${ages/4+2});
    let front:f32=.06+${lit(speed)}*hit.z;
    let band:f32=.085+.05*hit.z;
    let gap:vec2f=vec2f(x-hit.x,z-hit.y);
    let far:f32=front+2.7*band;
    if(hit.w>.0&&dot(gap,gap)<=far*far){
      let range:f32=length(gap);
      let q:f32=(range-front)/band;
      let fade:f32=1.-hit.z*${lit(1/life)};
      if(range<.5){
        lift=lift+hit.w*plungeBell(range*7.4)*hit.z*(.198*exp(1.-4.5*hit.z)-.75*exp(1.-15.*hit.z));
        spume=spume+hit.w*plungeBell(range*6.1)*smoothstep(.0,.12,hit.z)*exp(-2.6*hit.z)*fade;
      }
      if(q>-2.7){lift=lift+hit.w*.036*smoothstep(.03,.2,hit.z)*fade*fade*plungeBell(q)*cos(2.1*q);}
    }
  }
  let rise:f32=crest*(.1+.9*heap)*(.014+.078*fresh+.042*boil+.048*lowWave)-(.012+.045*fresh)*sheet+.075*collar+
    trail*(.04*lowWave+.019*boil+.05*(stock-.5))+.7*lift;
${frost?`
  // Under its lid the water is still and lies a little lower.
  let open:f32=smoothstep(-.035,.05,LOAD(runout,i,id.y).x-LOAD(control,0,${ages/4+1}).z);`:''}
  let h:f32=${frost?'open*':''}r.y*(.011*lowWave+.008*boil+.008*r.w+rise/(1.+5.*max(.0,rise)));
  let weight:f32=${local?'1.-smoothstep(.34,.5,max(abs(v-.5),abs(f32(i)/(clock.y*.5-1.)-.5)))':'1.'};
  let hold:f32=.05+.24*tau;
  let raft:f32=smoothstep(hold,hold+.34,.82*stock+.27*tear+.24*shred)*
    smoothstep(-.07,.1,d)*exp(-.5*tau)*(1.-smoothstep(2.1,3.,tau))*(.6+.16*boil);
  let body:f32=max(sheet*(.34+.6*fresh),crest*(.22+.74*fresh)*(.45+.55*heap));
  let froth:f32=smoothstep(.13,.74,body+(.32*shred+.16*boil)*smoothstep(.02,.2,body))*sqrt(o.y);
  return vec4f(x,clock.w+h*weight${frost?'-.03*(1.-open)':''},z,${frost?'open*':''}weight*clamp(max(collar,max(froth,raft))+.22*min(froth,raft)+.4*spume*(1.+.5*boil),.0,1.));`
}

// Approach rows then the ballistic curtain, released at t-age.
function fallBody(local,headRows,level,width,frost){
  // clock.w carries the freeze level. Frozen water leaves the sheet.
  const cut=s=>frost?`min(${s},.06*(LOAD(runout,i,id.y).x-clock.w))`:s
  const H=headRows,L=lit(level)
  return `
  let a:vec4f=LOAD(control,i,0);
  let b:vec4f=LOAD(control,i,1);
  if(id.y<${H}){
    let r:vec4f=LOAD(rail,i,id.y);
    let d:f32=r.z;
    let n:f32=plungeNoise(vec2f(r.x*3.9,(r.y-t*1.27)*3.3),grain);
    let surface:f32=plungeHead(t)+${local?'(1.-smoothstep(.39,1.34,d))*':''}(.022*n+.016*plungeNoise(vec2f(r.x*1.6,r.y*1.55-t*2.15),grain));
    if(id.x!=2*i){return vec4f(.15*max(.0,1.-d/.45),${cut('mix(b.w,.12,smoothstep(.0,.65,d))')},.0,.0);}
    return vec4f(r.x,mix(b.z,surface,smoothstep(.0,.62,d)),r.y,.37+.63*clamp((.075+.13*n)*(1.-smoothstep(.08,.84,d)),.0,1.));
  }
  let f:f32=f32(id.y-${H})/(clock.z-${lit(H+1)});
  let age:f32=f*a.w;
  let time:f32=t-age;
  let up:f32=plungeHead(time);
  let x:f32=a.x;
  let na:f32=plungeNoise(vec2f(2.3*x+.24*time,1.78*time+4.2),grain);
  let nb:f32=plungeNoise(vec2f(x*6.41-.56*time,3.3*time-2.),grain);
  let nc:f32=plungeNoise(vec2f(14.86*x+.8*time,6.17*time),grain);
  // Critical depth over the higher of crest and tailwater, d=.71*headroom.
  let sill:f32=max(a.z,${L});
  let headroom:f32=up+.029*na+.014*nb+.005*nc-sill;
  let depth:f32=.71*max(.0,headroom);
  let u:f32=sqrt(9.81*depth)*1.28;
  let vy:f32=-.145-.122*u;
  let vx:f32=(b.x+.061*na+.024*nb)*smoothstep(.0,.085,depth);
  let vz:f32=max(.48,u*(1.+b.y+.075*nb+.04*nc));
  let churn:f32=.45*na+.37*nb+.18*nc;
  // Free flight; discharge q=d*u is conserved so thickness=q/speed.
  let fy:f32=vy-age*9.81;
  let thick:f32=depth*u/sqrt(vx*vx+fy*fy+vz*vz);
  let py:f32=sill+depth+age*(vy-.5*9.81*age);
  let fine:f32=plungeNoise(vec2f(x*22.2+1.5*age,8.2*time),grain);
  let remaining:f32=thick-.001-f*f*(.0028+.009*(.5+.5*fine));
  // The ends fray, strand by strand. Same terms as the CPU twin.
  let end:f32=${lit(width)}*min(f32(i),clock.y*.5-1.-f32(i))/(clock.y*.5-1.);
  let hem:f32=end+.012-sqrt(f)*(.03+.2*clamp(.42+.45*plungeNoise(vec2f(.4*x+31.,2.1*time),grain)+.8*plungeNoise(vec2f(7.*x,8.3*time+7.),grain),.0,1.));
  let thread:f32=smoothstep(.46,.8,.5+.55*plungeNoise(vec2f(17.*x,2.6*time+9.),grain)+.35*plungeNoise(vec2f(6.3*x+5.,1.1*time),grain));
  let drip:f32=smoothstep(-.16,-.05,headroom)*smoothstep(.0,.12,f)*(.27+.6*thread)*smoothstep(.25,.55,end);
  let cover:f32=max(smoothstep(.0,.028,headroom)*smoothstep(-.008,.021,remaining)*smoothstep(.0,.07,hem),drip);
  // Signed wet margin: negative where the fragmenting jet has torn open.
  if(id.x!=2*i){
    let chord:f32=max(depth*u/vz,.004*drip);
    let late:f32=max(.0,age-.5);
    return vec4f(.15+.62*(min(age,.5)+late/(1.+late/.3)),${cut('max(min(min(headroom-.003,thick-.0019*f*f),.05*(cover-.22)),.05*(drip-.22))')},chord,min(py,up+.032)-chord-(${L}));
  }
  let air:f32=clamp((.14+.26*f+.34*f*f+.39*churn+.18*fine+.13*(1.-smoothstep(.01,.048,thick)))*smoothstep(.02,.36,f),.0,1.);
  return vec4f(x+age*vx+f*.007*fine,min(py,up+.032),a.y+age*vz+.013*f*fine,.37*cover+.63*air*smoothstep(.68,1.,cover));`
}

// Hardware bilinear filtering quantises sub-texel coordinates enough
// to change coverage at very thin tips. Match the CPU interpolation.
export const plungeNoise=`
fn plungeNoise(p:vec2f,tex: texture_2d<f32>)->f32{
  let f:vec2f=fract(p);
  let v:vec2f=f*f*(vec2f(3.)-2.*f);
  let a:vec2i=vec2i(floor(p))&vec2i(255);
  let b:vec2i=(a+vec2i(1))&vec2i(255);
  let lo:f32=mix(LOAD(tex,a.x,a.y).r,LOAD(tex,b.x,a.y).r,v.x);
  let hi:f32=mix(LOAD(tex,a.x,b.y).r,LOAD(tex,b.x,b.y).r,v.x);
  return mix(lo,hi,v.y);
}`
const recall=`
fn plungeKept(i:i32,n:i32,top:i32,tex: texture_2d<f32>)->f32{
  if(i<0||i>top){return .0;}
  let row:i32=n/4;
  let v:vec4f=LOAD(tex,i,row+1);
  let k:i32=n-4*row;
  return v[k];
}
fn plungeRecall(lane:f32,age:f32,span:f32,tex: texture_2d<f32>)->f32{
  let i:i32=i32(floor(lane));
  let n:i32=i32(floor(age));
  let top:i32=i32(span+.5);
  let u:f32=lane-floor(lane);
  return mix(mix(plungeKept(i,n,top,tex),plungeKept(i+1,n,top,tex),u),
    mix(plungeKept(i,n+1,top,tex),plungeKept(i+1,n+1,top,tex),u),age-floor(age));
}`

export function plungeKernel({pool=false,local=false,headRows,start=-1.62,level=0,stage=.89,flow='normal',lanes=9,width=4.1,frost=false}={}){
  if(typeof pool!=='boolean'||typeof local!=='boolean'||![start,level,stage].every(Number.isFinite)||
    !['low','normal','high','cycle'].includes(flow)||(!pool&&!(Number.isInteger(headRows)&&headRows>=1)))
    throw new RangeError('Invalid plunge kernel')
  const fn=`
fn sheetVertex(uv0:vec2f,clock:vec4f,control: texture_2d<f32>,rail: texture_2d<f32>,grain: texture_2d<f32>${frost?',runout: texture_2d<f32>':''})->vec4f{
  let id:vec2i=vec2i(uv0*clock.yz);
  let i:i32=id.x/2;
  let t:f32=clock.x;${pool?poolBody(local,start,lanes,width,frost):fallBody(local,headRows,level,width,frost)}
}`
  const library=`
fn plungeBell(x:f32)->f32{return exp(-x*x);}${plungeNoise}${pool?recall:headSource(stage,flow)}`
  return gridProgram(fn,library)
}
