import {table,gridProgram,sheetGrid} from './sheet-grid.js'
import {lit} from './offshore/dialect.js'

// Both graphics APIs evaluate this function once into a floating point
// strip. The front and exit captures only fetch the existing positions.
// No readback and no per-vertex CPU upload.
function gridShader({resolution,contactDrop,contactZ},length,shore,level,speed,runout){
  const area=runout?'vec4f('+runout.box.map(x=>lit(x)).join(',')+')':''
  const fn=`
fn sheetVertex(uv0:vec2f,clock:vec4f,control: texture_2d<f32>,rail: texture_2d<f32>,TEX(grain)${runout?',TEX(runout)':''})->vec4f{
  let id:vec2i=vec2i(uv0*clock.yz);
  let i:i32=id.x/2;
  let a:vec4f=LOAD(control,i,0);
  let b:vec4f=LOAD(control,i,1);
  let c:vec4f=LOAD(control,i,2);
  let d:vec4f=LOAD(control,i,3);
  let e:vec4f=LOAD(control,i,4);
  let l:vec4f=LOAD(control,i,5);
  let x:f32=a.x;
  let t:f32=clock.x;
  let h:f32=max(.02,a.z);
  let v:f32=f32(id.y)/(clock.z-1.);
  let hit:vec4f=LOAD(control,i,7);
  let outer:f32=max(.0,(.193-v)/.193);
  let base:f32=a.y+${lit(length)}*(-.765+(v-.193)*1.24)-136.*outer*outer*outer;
  let span:vec4f=LOAD(control,i,6);
  let pivot:f32=(v-.58)/.19;
  var follow:f32=a.w+span.z*pivot*(.75+.25*pivot*pivot);
  if(v<.39){
    follow=mix(a.y-${lit(.765*length)},a.w-span.z,(v-.193)/.197)-136.*outer*outer*outer;
  }
  if(v>.77){
    follow=mix(a.w+span.z,a.y+${lit((.807*1.24-.765)*length)},(v-.77)/.23);
  }
  let s:f32=mix(base,follow,span.y);
  let scale:f32=(s-a.w)/h;
  let u:f32=clamp(scale/7.2+.5,.0,1.)*${lit(resolution)};
  let index:i32=min(${resolution-1},i32(u));
  let blend:f32=u-f32(index);
  let p:vec4f=mix(LOAD(rail,index,0),LOAD(rail,index+1,0),blend);
  let aux:vec4f=mix(LOAD(rail,index,1),LOAD(rail,index+1,1),blend);
  let arc:f32=mix(aux.y,mix(aux.z,aux.w,b.z),b.y);
  // Measure distance along the complete fold from the crest. Opposite
  // sides of the lip therefore never borrow the same film coordinates.
  let along:f32=(scale+arc)*h;
  let flowTime:f32=clamp(b.w+.94,.0,1.5);
  let travel:f32=.76*flowTime+.51*flowTime*flowTime;
  let crush:f32=span.x;
  let mt:f32=along-travel;
  let rel:f32=s-a.y;
  let theta:f32=(s-c.z)*${lit(2*Math.PI/length)};
  let shortWave:f32=.074*surfNoise(vec2f(.57*x-.071*t,.87*s-.32*t),TEXARG(grain))+.034*surfNoise(vec2f(1.21*x+.11*t,1.37*s-.72*t),TEXARG(grain));
  let envelope:f32=1.-smoothstep(24.,78.,-rel);
  var y:f32=l.w*envelope*clamp(-rel*.34,.0,1.)*(.186*cos(theta)+.063*cos(2.*theta+.53)+shortWave);
  var z:f32=s;
  var foam:f32=.0;
  var film:f32=.0;
  var spent:f32=.0;
  if(abs(scale)<3.6 && b.x>.0){
    let w:f32=b.y*b.y;
    let drop:f32=p.z*${lit(contactDrop-.001)}*b.z*b.z*(1.-smoothstep(.24,.365,b.w));
    let lean:f32=p.z*.318*b.z;
    let bands:f32=surfNoise(vec2f(x*3.2-.41*t,2.45*(s-a.w)-1.42*t),TEXARG(grain));
    let rough:f32=p.w*(.012*c.w+.008*bands)*(1.-p.z)*(1.-smoothstep(1.9,2.4,scale));
    let cap:f32=mix(aux.x*(.87+.09*b.x),p.y-drop,w*w)+rough+span.w*p.z;
    let shift:f32=mix(.14*aux.x,p.x+lean,b.y);
    let squeeze:f32=crush*(1.-smoothstep(2.84,3.55,abs(scale)));
    z=s+a.z*b.x*mix(shift,${lit(contactZ)}-scale,squeeze);
    y=mix(y,a.z*cap*(1.-.92*c.x)*(1.-squeeze*.68),b.x*(1.-smoothstep(2.94,3.6,abs(scale))));
    // Two cohorts of entrained air ride over the crown. Transport each
    // through its acceleration interval, then drain the older deposit.
    let tail:f32=surfNoise(vec2f(2.74*x-.28*flowTime,.92*mt),TEXARG(grain));
    let pore:f32=surfNoise(vec2f(6.52*x+1.41*mt,3.8*mt-.71*x),TEXARG(grain));
    let swept:f32=surfBell((mt+.19*h+.062*tail)/(.34*h+.082));
    let young:f32=surfBell((mt+.91*h+.1*bands)/(.49*h+.07));
    let coverage:f32=clamp(.65+.37*tail+.34*pore+.14*d.z,.0,1.);
    let crown:f32=(.96*swept+.57*young+.17*p.w+.26*p.z)*d.x*d.y*coverage;
    let shear:f32=crown*(.025*pore+.038*tail)*h*(1.-c.x)*(1.-p.z*b.z);
    y=y+shear;
    film=p.z*b.y;
    spent=p.z*smoothstep(.04,.3,crush)*(1.-smoothstep(.4,.62,b.w));
    let rim:f32=p.z*p.z*b.y*d.x*(.48+.38*tail+.28*pore);
    let worn:f32=mix(1.,smoothstep(.38,.94,coverage),hit.y);
    foam=clamp(crown+rim+(c.x*worn+c.y)*p.w*.8*b.x,.0,1.);
  }
  var torn:f32=1.;
  if(rel> -6.){
    let xz:f32=surfNoise(vec2f(1.9*x-.17*t,1.31*z+.74*t),TEXARG(grain));
    let carried:f32=z-e.y;
    let reach:f32=.35+.55*e.x;
    let roller:f32=surfBell(carried/mix(reach,.74*reach,step(.0,carried)))*l.y;
    let lump:f32=surfNoise(vec2f(2.43*x+hit.w,2.71*carried+1.83*e.x),TEXARG(grain));
    let strand:f32=surfNoise(vec2f(3.71*x+.46*xz-hit.w,1.07*z-.31*e.x),TEXARG(grain));
    let clot:f32=mix(1.,smoothstep(-.62,.34,lump+.4*strand),hit.y);
    let raft:f32=mix(1.3,1.5*smoothstep(-.2,.5,strand+.36*lump),hit.y);
    let trail:f32=surfBell((carried+.46+.23*e.x)/(1.11+.53*e.x))*l.x;
    let retreat:f32=surfBell((z-a.y+.78+1.63*l.z)/1.22)*e.w;
    let wash:f32=e.z*smoothstep(-2.39,-.21,z-a.y);
    let wrack:f32=.041*xz+.019*surfNoise(vec2f(5.33*x,4.52*z+2.55*t),TEXARG(grain));
    torn=1.-.8*hit.y*(1.-smoothstep(1.1,1.9,e.x))*(1.-smoothstep(-.75,.05,z-a.y))*(1.-smoothstep(-.46,.3,strand+.7*lump));
    let spume:f32=smoothstep(-.31,-.016,carried)*(1.-smoothstep(.0,.63,carried));
    let strip:f32=smoothstep(-.072,.09,z-a.y+.75)*smoothstep(.041,.136,wash);
    y=y+wash*(1.+wrack*1.26)+roller*(.35+.115*lump+1.19*wrack+.086*spume)+retreat*(.056+.65*wrack)-hit.x*(1.-.2*film)*surfBell((carried+hit.z)/(.2+.21*a.z));
    foam=foam+roller*(1.46+.47*xz+.28*d.z)*clot+trail*(.51+.51*xz+.21*d.z)*raft+retreat*(.24+.49*xz)+strip*(.17+.42*d.w+.29*xz);
  }
  ${runout?`
  let area:vec4f=${area};
  let st:vec2f=(vec2f(x,z)-area.xy)*area.zw;
  let coverage:f32=smoothstep(.0,.095,min(st.x,1.-st.x))*smoothstep(.0,.14,st.y)*(1.-smoothstep(.92,1.,st.y));
  if(coverage>.0){
    let flowUV:vec2f=vec2f(st.x,(st.y*${lit(runout.sim.nz)}+1.)/${lit(2*(runout.sim.nz+2))});
    let fluid:vec4f=SAMPLE(runout,flowUV,.0);
    y=mix(y,fluid.r,coverage);
    foam=mix(clamp(foam,.0,1.),min(1.,fluid.g*.84)*torn,coverage);
  }`:''}
  // The air of the collapsing pocket leaves as foam. Clear water there
  // would draw the last of the fold as a dark slit across the white.
  foam=max(foam,.94*spent);
  // Keep the label continuous when the strip compresses at impact.
  // At maximum collapse the surviving film follows the roller.
  let draining:f32=mix(mt,z-a.w-travel,smoothstep(.04,.49,b.w));
  if(id.x!=2*i){return vec4f(.7+.1*draining,1.,.0,.0);}
  return vec4f(x,${lit(level)}+y,z,clamp(foam,.0,1.));
}`
  const library=`
fn surfBell(x:f32)->f32{return exp(-x*x);}
fn surfNoise(p:vec2f,TEX(tex))->f32{
  let f:vec2f=fract(p);
  let v:vec2f=f*f*(vec2f(3.)-2.*f);
  return SAMPLE(tex,(floor(p)+v+vec2f(.5))/256.,.0).r*2.-1.;
}`
  return gridProgram(fn,library)
}

export function createSurfGrid(native,zone,lines,states,rows,stats,width,runout) {
  const columns=lines.length
  const p=new Float32Array(columns*32)
  const control=table(p,columns,8),rail=table(zone.grid.rail,zone.grid.resolution+1,2)
  const code=gridShader(zone.grid,zone.length,zone.shore,zone.level,zone.speed,runout)
  const q=4*columns
  const sample={}
  function prepare(t){
    let high=0,over=0,power=0,foam=0,reach=-Infinity
    runout?.update(t)
    for(let i=0;i<columns;i++){
      const line=lines[i],a=zone.prepare(line,t,states[i])
      let k=4*i
      p[k]=line.x;p[k+1]=line.edge;p[k+2]=a.height;p[k+3]=a.front;k+=q
      p[k]=a.gain;p[k+1]=a.fold;p[k+2]=a.flight;p[k+3]=a.age;k+=q
      p[k]=a.roll;p[k+1]=a.spill;p[k+2]=a.wavePhase;p[k+3]=a.texture;k+=q
      p[k]=a.feather;p[k+1]=a.crestPatch;p[k+2]=a.pore;p[k+3]=a.airStrip;k+=q
      p[k]=a.hitAge;p[k+1]=a.roller;p[k+2]=a.uprush;p[k+3]=a.back;k+=q
      p[k]=a.residual;p[k+1]=a.rollerStrength;p[k+2]=a.run;p[k+3]=a.carrier
      p[k+q]=a.crush;p[k+q+1]=a.focus;p[k+q+2]=a.extent;p[k+q+3]=a.fringe
      k+=2*q
      p[k]=a.dent;p[k+1]=a.tear;p[k+2]=a.ahead;p[k+3]=a.salt
      if(Math.abs(line.x)>.26*width)continue
      if(a.hitAge<.23)power+=a.old.energy*(1-a.hitAge/.23)
      // Independent CPU witnesses at the lip, inside the tube and at the
      // run-up limit. No texture transfer or synchronisation with the GPU.
      zone.point(a,a.front-.32*a.height,sample)
      const outer=sample.z
      high=Math.max(high,sample.y-zone.level)
      foam+=sample.foam
      zone.point(a,a.front+1.13*a.height,sample)
      over=Math.max(over,outer-sample.z)
      if(!runout){
        const station=line.edge+a.uprush/line.slope
        zone.point(a,station,sample)
        reach=Math.max(reach,station+(sample.y-zone.bottom(line.x,station))/line.slope)
      }
    }
    stats.height=high;stats.turnback=over;stats.hitEnergy=power/columns
    stats.foam=foam/columns
    if(!runout)stats.landward=Number.isFinite(reach)?reach:zone.shore
  }
  return sheetGrid(native,{name:'folded surf',columns,rows,code,control,rail,noise:zone.grid.noise,runout,prepare})
}
