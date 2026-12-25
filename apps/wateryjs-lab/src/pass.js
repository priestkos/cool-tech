import { surfaceVariant } from './surface-variant.js'
import { interfaceBody, sunInputs, sunWaves } from './interface.js'
import { immersion } from './immersion.js'
import { airInputs } from './entrainment.js'
import { boils } from './plunge.js'
import { shoreline, shorePonds } from './shore-light.js'
import {detailedBands} from './spectrum.js'
import {waterOpticsGLSL} from './optics.js'
import {contactGLSL,contactLimit,contactUniforms} from './contact.js'

// The two backends share one fragment body. Depth and render-target UV
// conventions, image bindings and output transfer live at the edges.
export const inputs={
  ...airInputs,
  waSoilA:'vec4',waSoilB:'vec4',
  ...Object.fromEntries(Array.from({length:6},(_,i)=>['waLift'+i,'vec4'])),
  ...sunInputs,...Object.fromEntries(contactUniforms('wa').map(k=>[k,'vec4'])),waDrift:'vec4',waRest:'vec4',waFilter:'vec4',waPhase:'vec4',waTiles:'vec4',
  waBedTexel:'vec4',waPool:'vec4',waBankBounds:'vec4',waPort:'vec4',waDynamics:'vec4',waSurvey:'vec4',waVolume:'vec4',waOptions:'vec4',waMedium:'vec4',waBox0:'vec4',waBox1:'vec4',waBox2:'vec4',waBox3:'vec4',
  waPlane0:'vec4',waPlane1:'vec4',waPlane2:'vec4',waPlane3:'vec4',waReservoirDepth:'vec4',
  waCurrent0:'vec4',waCurrent1:'vec4',waCurrent2:'vec4',waCurrent3:'vec4',
  waOrigin:'vec4',waGrain:'vec4',waSection:'vec4',waInside:'vec4',
  waCut0:'vec4',waCut1:'vec4',waCut2:'vec4',waCut3:'vec4',waCutBed:'vec4',
  waEye:'vec4',waLens:'vec4',waClip:'vec4',waFrame:'mat3',
  waSun:'vec4',waTone:'vec4',waSky:'vec4',waLight:'vec4',waAir:'vec4',waOpt:'vec4',
  waMotion:'vec4',waClock:'vec4',waBounds:'vec4',waMap:'vec4',waBandA:'vec4',waBandB:'vec4',waBandC:'vec4',
  waHitA:'vec4',waHitB:'vec4',waHitC:'vec4',waHitD:'vec4',waHitE:'vec4',waHitF:'vec4',
  // Shore memory: 16 wetting ages, height range and run-up, state, hollows.
  waShore0:'vec4',waShore1:'vec4',waShore2:'vec4',waShore3:'vec4',waShoreRange:'vec4',waShoreState:'vec4',
  waHollow0:'vec4',waHollow1:'vec4',waHollow2:'vec4',waHollow3:'vec4',
  waHollowLevel0:'vec4',waHollowLevel1:'vec4',waHollowLevel2:'vec4',waHollowLevel3:'vec4',
  // Optical transit (W03): two sun occluders (centre + direct share, half
  // axes u + active flag, v), direct share and Fresnel transmission of the
  // sun, and up to three diagnostic inset panels (modes, size).
  waOccC0:'vec4',waOccU0:'vec4',waOccV0:'vec4',waOccC1:'vec4',waOccU1:'vec4',waOccV1:'vec4',
  waTransit:'vec4',waInspect:'vec4',waChart:'vec4',waWashBox:'vec4',waWashState:'vec4',
  waFetch:'vec4',waTurnA:'vec4',waTurnB:'vec4'
}
export const images={waRays:'colour',waBubbles:'map',waBank:'map',waAirProbe:'colour',waColour:'colour',waMirror:'colour',waHistory:'colour',waBed:'colour',waBedDepth:'depth',waSheet:'colour',waSheetDepth:'depth',waDepth:'depth',waField:'map',waEnv:'map',waNoise:'map',waAtlas:'array'}
export function bandTimes(clock,slot,band,first){
  const n=detailedBands[band]
  const f=((clock%n.period+n.period)%n.period)*n.frames/n.period
  const i=Math.round(f)
  slot.set(first+(i-1+n.frames)%n.frames,first+i%n.frames,first+(i+1)%n.frames,f-i)
}
const coreFunctions=waterOpticsGLSL.slice(waterOpticsGLSL.indexOf('float waterBedFocus('))
const read=(name,kind)=>{
  if(kind==='array')return 'vec4 read_'+name+'(vec2 q,float layer,float level){return textureLod('+name+',vec3(q,layer),level);}'
  if(kind==='depth')return 'float read_'+name+'(vec2 q){return textureLod('+name+',q,0.).x;}'
  return 'vec4 read_'+name+'(vec2 q,float level){return textureLod('+name+',q,level);}'
}
export const waterBody=/*glsl*/`
${coreFunctions}

float waDistance(vec2 q){
  float d=read_waDepth(q);
  if(waOpt.w>.5)d=1.-d;
  return waClip.x/((1.-d)+d*(waClip.x/waClip.y));
}
vec3 waView(vec2 q){
  return waFrame*vec3((q-waLens.zw)/waLens.xy,-1.);
}
vec2 waProject(vec3 p){
  vec3 v=transpose(waFrame)*(p-waEye.xyz);
  return waLens.zw+waLens.xy*v.xy/max(.0001,-v.z);
}
float waMargin(vec2 q){
  vec2 k=min(q,vec2(1.)-q);
  return smoothstep(.001,.043,min(k.x,k.y));
}
${interfaceBody}
${sunWaves}
vec3 waSkyLight(vec3 d,float level){
  vec3 direction=normalize(vec3(d.x,max(.0002,d.y),d.z));
  vec3 c=mix(waSky.rgb,waAir.rgb,smoothstep(.04,.83,direction.y));
  if(waSky.w>0.){
    vec2 uv=vec2(atan(direction.x,-direction.z)*.159154943+.5,asin(direction.y)*.318309886+.5);
    vec3 env=read_waEnv(uv,level).rgb;
    c=env*waSky.w;
  }
  return c;
}
vec2 waPulse(vec2 p,vec4 hit,float width){
  if(hit.z<0.||hit.z>3.1)return vec2(0.);
  vec2 delta=p-hit.xy;
  float r=max(length(delta),.0001);
  float age=hit.z;
  float k=r-age*.71;
  float envelope=exp(-k*k/(.004+.041*age)-age*1.3);
  float phase=k*(51.-6.*age)-age*4.;
  float fade=(1.-smoothstep(.012,.065,width))*smoothstep(.001,.064,r);
  return delta*(sin(phase)*envelope*hit.w*fade*.19/r);
}
vec3 waDrops(vec2 p,float t,float width){
  vec4 seed=read_waNoise((floor(p)+vec2(.5))*.00390625,0.);
  float epoch=floor(t+seed.z);
  vec2 jitter=fract(seed.xy+vec2(.47540984,.73224044)*epoch);
  vec2 delta=fract(p)-mix(vec2(.343),vec2(.657),jitter);
  float r=length(delta);
  float age=fract(t+seed.z);
  float k=r-.439*age;
  float wave=(sin(94.*k)+.38*sin(148.*k))*exp(-378.*k*k-2.54*age);
  float visibility=smoothstep(.0,.038,age)*(1.-smoothstep(.77,1.,age))*(1.-smoothstep(.009,.034,width));
  float azimuth=dot(delta,vec2(.51,-.86))/max(.001,r);
  float lobe=.18+.82*azimuth*azimuth;
  float rim=exp(-3720.*k*k-2.17*age)*visibility*lobe;
  rim+=.65*exp(-700.*r*r-14.*age)*visibility;
  vec2 slope=delta*(wave*smoothstep(.004,.056,r)*(1.-smoothstep(.264,.344,r))/
     (max(.006,r)*(1.+13.*width)));
  return vec3(slope*visibility,rim);

}
// A projected step can cross the receiver and the edge of the frame
// together. Clip the last bracket in homogeneous space before discarding
// the ray. This also handles off-centre lenses and reflections.
float waLastVisible(vec3 origin,vec3 ray,float distanceLimit){
  vec3 o=transpose(waFrame)*(origin-waEye.xyz);
  vec3 v=transpose(waFrame)*ray;
  vec2 low=waLens.zw-waClip.zw*.25;
  vec2 high=vec2(1.)-waLens.zw-waClip.zw*.25;
  vec2 a=waLens.xy*o.xy;
  vec2 b=waLens.xy*v.xy;
  vec2 nearEdge=(a-low*o.z)/max(vec2(.0000001),low*v.z-b);
  vec2 farEdge=(-a-high*o.z)/max(vec2(.0000001),high*v.z+b);
  vec2 edge=min(nearEdge,farEdge);
  return clamp(min(edge.x,edge.y),.0,distanceLimit);
}
// Past the frame the outermost texels carry on for a while: a bank does not
// end where the picture does, and a pale strip of sky along its edge shows.
float waPast(vec2 q){
  vec2 k=max(-q,q-vec2(1.));
  return max(.0,max(k.x,k.y));
}
// Share of a step across the screen that still shows something solid.
float waSkyline(vec2 uv,vec2 way){
  float a=.0;
  float b=1.;
  if(waDistance(clamp(uv+way,waClip.zw*.5,vec2(1.)-waClip.zw*.5))<waClip.y*.996)return 1.;
  for(int k=0;k<4;k++){
    float mid=.5*(a+b);
    if(waDistance(clamp(uv+way*mid,waClip.zw*.5,vec2(1.)-waClip.zw*.5))<waClip.y*.996)a=mid;
    else b=mid;
  }
  return .5*(a+b);
}
// Resolve only geometry above the plane. Misses and occluded samples
// fade to the host's environment rather than picking up the river bed.
vec4 waTrace(vec3 origin,vec3 ray,float travel,float waterLevel){
  vec3 eyeRay=transpose(waFrame)*ray;
  if(eyeRay.z>.55||ray.y<.012||waOpt.x<.5)return vec4(0.);
  float d=.057+.006*travel;
  float last=.005;
  vec2 rim=waClip.zw*.5;
  for(int j=0;j<13;j++){
    vec3 p=origin+ray*d;
    vec2 q=waProject(p);
    float past=waPast(q);
    if(past>.45)break;
    q=clamp(q,rim,vec2(1.)-rim);
    float z=waDistance(q);
    float gap=travel-eyeRay.z*d-z;
    if(gap>0.&&z<waClip.y*.996){
      float a=last;
      float b=d;
      // The march doubles its stride about every other step, so a far
      // bracket is metres long. Stop too early and the rest of it decides,
      // pixel by pixel, between a hit and a miss.
      for(int k=0;k<9;k++){
        float mid=.5*(a+b);
        vec2 uv=clamp(waProject(origin+ray*mid),rim,vec2(1.)-rim);
        if(travel-eyeRay.z*mid>waDistance(uv))b=mid;
        else a=mid;
      }
      vec2 uv=waProject(origin+ray*b);
      past=waPast(uv);
      uv=clamp(uv,rim,vec2(1.)-rim);
      float depth=waDistance(uv);
      float actual=waEye.y+waView(uv).y*depth-waterLevel;
      float error=abs(travel-eyeRay.z*b-depth);
      // Depth texels are point samples. A receiver seen edge-on, such as the
      // underside of a slab, climbs by more than the tolerance from one
      // texel to the next. Its smaller one-sided step is that slope; at a
      // silhouette, where the ray passes behind, it stays small.
      float above=abs(waDistance(uv+vec2(.0,waClip.w))-depth);
      float below=abs(waDistance(uv-vec2(.0,waClip.w))-depth);
      error=max(.0,error-2.*min(above,below));
      float ok=(1.-smoothstep(.064,.39+.075*b,error))*smoothstep(-.004,.027,actual);
      if(ok<=.0)return vec4(.0);
      // Ripples too fine for the normal spread the mirrored ray. Its print on
      // the receiver grows with the way back, mostly upright: crisp at a wall's foot, soft
      // towards its top. Look for the skyline to either side and above.
      vec2 blur=min(vec2(.15,1.)*waLens.xy*(.05*b/max(.1,depth)),vec2(.03,.05));
      // Sideways one row up: on the lower edge of a slab the sky shows through
      // every pixel step of that edge, and each step would print a thin line.
      vec2 row=uv+vec2(.0,1.5*waClip.w);
      float open=min(waSkyline(row,vec2(blur.x,.0)),waSkyline(row,vec2(-blur.x,.0)));
      open=min(open,waSkyline(uv,vec2(.0,blur.y)));
      ok*=smoothstep(.0,1.,open);
      vec2 side=blur*.45*open;
      vec3 c=.4*read_waColour(uv,0.).rgb;
      c+=.2*read_waColour(clamp(uv+vec2(side.x,.0),rim,vec2(1.)-rim),0.).rgb;
      c+=.2*read_waColour(clamp(uv-vec2(side.x,.0),rim,vec2(1.)-rim),0.).rgb;
      c+=.2*read_waColour(clamp(uv+vec2(.0,side.y),rim,vec2(1.)-rim),0.).rgb;
      return vec4(c,ok*(1.-smoothstep(.08,.45,past)));
    }
    last=d;
    d=1.47*d+.037;
  }
  return vec4(0.);
}
// Slope of the rings a fall sends out over a still pool. Five places along
// its foot beat on their own slow clocks. Short waves die first, so the water
// is busy beside the foam, then regular, then a mirror.
vec2 waFallRings(vec2 p,float width){
  vec2 sum=vec2(.0);
  float mid=.5*(waPlumeBox.x+waPlumeBox.y);
  // The clock wraps after 100 s. Whole turns per wrap keep the rings running.
  float turn=.0628318531*waClock.x;
  for(int j=0;j<5;j++){
    float n=float(j);
    vec2 d=p-vec2(waPlume.x+3.5*waPlume.y+waSurge.w*(.2*n-.4+.05*sin(2.4*n)),mid+.07*sin(4.1*n));
    float r=max(.05,length(d));
    float k=29.+4.3*sin(1.9*n+.6);
    float beat=.6+.4*sin(1.7*r-(13.+2.*n)*turn+2.3*n);
    float a=cos(k*r-271.*turn+2.6*n)*exp(-.8*r)*beat*(1.-smoothstep(.04,.11,width));
    a+=.8*cos(1.75*k*r-366.*turn+1.3*n)*exp(-1.7*r)*beat*(1.-smoothstep(.02,.06,width));
    sum+=d/r*a;
  }
  return sum;
}
float waFresnel(float incident){
  float t=sqrt(1.-(1.-incident*incident)*.56278136);
  float a=(incident-1.333*t)/(incident+1.333*t);
  float b=(1.333*incident-t)/(1.333*incident+t);
  return .5*(a*a+b*b);
}
// Host-declared sun occluder: a rectangle with centre c and half axes u, v
// (u.w>.5 when active). Fraction of the solar disc hidden along o+s*t for
// lo<t<hi. The finite disc widens the edge with distance; same terms as
// shadeCover in transit.js.
float waBlock(vec3 o,vec3 s,vec4 c,vec4 u,vec4 v,float lo,float hi,float blur){
  if(u.w<.5)return 0.;
  vec3 n=normalize(cross(u.xyz,v.xyz));
  float facing=dot(s,n);
  if(abs(facing)<.000001)return 0.;
  float t=dot(c.xyz-o,n)/facing;
  if(t<=lo||t>=hi)return 0.;
  vec3 h=o+s*t-c.xyz;
  float lu=length(u.xyz);
  float lv=length(v.xyz);
  float w=.0047*t/max(.2,abs(facing))+blur+.0002;
  return smoothstep(-w,w,lu-abs(dot(h,u.xyz))/lu)*smoothstep(-w,w,lv-abs(dot(h,v.xyz))/lv);
}
float waSunOpen(vec3 o,vec3 s,float lo,float hi,float blur){
  float a=waBlock(o,s,waOccC0,waOccU0,waOccV0,lo,hi,blur);
  float b=waBlock(o,s,waOccC1,waOccU1,waOccV1,lo,hi,blur);
  return (1.-a)*(1.-b);
}
// Remove the blocked direct share from a receiver's opaque radiance.
vec3 waShaded(vec3 c,float open){
  return c*(1.-waTransit.x*(1.-open));
}
// Optical diagnostics (confidence, path, receiverId) show dry pixels as a
// dim grey copy of the scene.
vec3 waDry(vec3 c,float mode){
  if(mode>17.5)return vec3(dot(c,vec3(.3,.59,.11))*.3);
  return c;
}
vec3 waRamp(float x){
  float t=clamp(x,.0,1.);
  return clamp(vec3(1.5-abs(4.*t-3.),1.5-abs(4.*t-2.),1.5-abs(4.*t-1.)),vec3(.0),vec3(1.));
}

// Intersect each surveyed patch in its own local frame. Taking the nearest
// positive hit avoids sorting or compositing full-screen layers per pond.
vec4 waBody(vec3 eye,vec3 sight,vec4 box,vec4 plane,vec4 stream,float id,vec4 best){
  vec2 rel=eye.xz-box.xy;
  float drop=dot(sight.xz,plane.yz)-sight.y;
  if(drop<=.00001)return best;
  float distanceToPlane=(eye.y-waEye.w-plane.x-dot(rel,plane.yz))/drop;
  if(distanceToPlane<=0.||distanceToPlane>=best.x)return best;
  vec2 r=rel+sight.xz*distanceToPlane;
  vec2 at=vec2(stream.z*r.x+stream.w*r.y,stream.z*r.y-stream.w*r.x)*box.zw;
  float radial=max(abs(at.x),abs(at.y));
  if(plane.w>.5)radial=dot(at,at);
  if(radial>1.)return best;
  return vec4(distanceToPlane,plane.yz,id);
}
vec4 waInterface(vec3 start,vec3 sight){
  vec4 best=vec4(waClip.y+1.,0.,0.,-1.);
  if(waOptions.x<-.5){
    if(sight.y<-.00001)best=vec4((start.y-waEye.w)/(-sight.y),0.,0.,-1.);
    return best;
  }
  if(waOptions.x>.5)best=waBody(start,sight,waBox0,waPlane0,waCurrent0,0.,best);
  if(waOptions.x>1.5)best=waBody(start,sight,waBox1,waPlane1,waCurrent1,1.,best);
  if(waOptions.x>2.5)best=waBody(start,sight,waBox2,waPlane2,waCurrent2,2.,best);
  if(waOptions.x>3.5)best=waBody(start,sight,waBox3,waPlane3,waCurrent3,3.,best);
  return best;
}
// When the transmitted ray runs out of screen, a reservoir still knows
// its supporting plane. Require agreement with the visible opaque bed.
// The measured colour stays with the host. Extend only the light path.
vec4 waFloorHit(vec3 origin,vec3 ray,vec3 base,vec4 box,vec4 plane,vec4 stream,float depth){
  float floorY=waEye.w+plane.x-depth;
  float error=base.y-floorY-dot(base.xz-box.xy,plane.yz);
  float drop=dot(ray.xz,plane.yz)-ray.y;
  if(depth<=.0||error<-.026||drop<.1)return vec4(.0);
  float span=(origin.y-floorY-dot(origin.xz-box.xy,plane.yz))/drop;
  if(span<=.0||span>7.)return vec4(.0);
  vec3 hit=origin+ray*span;
  vec2 rel=hit.xz-box.xy;
  vec2 p=vec2(stream.z*rel.x+stream.w*rel.y,stream.z*rel.y-stream.w*rel.x)*box.zw;
  float radius=max(abs(p.x),abs(p.y));
  if(plane.w>.5)radius=dot(p,p);
  // A low view meets the side of a pier long before the bed behind it. The
  // refracted ray dives steeper and often lands short of that wall: both
  // sides of the pier's edge then look at one and the same floor.
  float spare=length(base.xz-origin.xz)-span*length(ray.xz);
  float agree=max(1.-smoothstep(.004,.026,abs(error)),smoothstep(.0,.5,spare));
  return vec4(hit,agree*(1.-smoothstep(.94,1.,radius)));
}
float waMud(vec2 p,vec2 flow,vec4 hit,vec4 lift){
  if(hit.z<.0||lift.w<=.0)return 0.;
  float age=hit.z;
  float slip=.142*(1.-exp(-4.6*age));
  vec2 d=p-hit.xy-flow*(age*.51)-slip*lift.xy;
  float r=.62*lift.z+.168*sqrt(age);
  float stretch=1.+.8*min(1.,length(lift.xy));
  float along=dot(d,lift.xy)/max(.0001,length(lift.xy));
  float d2=dot(d,d)+along*along*(1./(stretch*stretch)-1.);
  return hit.w*lift.w*exp(-d2/(r*r)-.87*age)*smoothstep(.0,.11,age)*(1.-smoothstep(2.2,3.1,age));
}
float waBedDust(vec2 p,vec2 flow){
  float dust=waMud(p,flow,waHitA,waLift0)+waMud(p,flow,waHitB,waLift1)+waMud(p,flow,waHitC,waLift2);
  return dust+waMud(p,flow,waHitD,waLift3)+waMud(p,flow,waHitE,waLift4)+waMud(p,flow,waHitF,waLift5);
}
// A near-bed lens through suspended grains. Projection is clipped at
// the solid hit. The coarser Eulerian field carries the dispersed tail.
float waCloud(vec3 eye,vec3 ray,float path,vec4 hit,vec4 lift,float bed){
  if(hit.z<.0||lift.w<=.0||bed>=waMedium.x)return .0;
  float age=hit.z;
  float rise=(.031+.15*hit.w)*(1.-exp(-5.3*age))*exp(-.51*age);
  vec2 flow=waSite(hit.xy).xy;
  vec2 mid=hit.xy+flow*(age*.51)+lift.xy*(.142*(1.-exp(-4.6*age)));
  vec3 centre=vec3(mid.x,bed+.71*rise,mid.y);
  float w=.62*lift.z+.168*sqrt(age);
  vec3 unit=vec3(w,max(.022,rise*1.14),w);
  vec3 v=ray/unit;
  float t=clamp(dot((centre-eye)/unit,v)/dot(v,v),.0,path);
  vec3 p=eye+ray*t;
  float d=(p.y-centre.y)/unit.y;
  float detail=read_waNoise(vec2(p.x+.51*p.z,p.y+.36*p.z)*2.1-vec2(.0,.13)*age,.72).a;
  return waMud(p.xz,flow,hit,lift)*exp(-d*d)*(.64+detail)*smoothstep(.0,.026,path);
}
${contactGLSL('wc')}
// Steady head of the flow past every hull, metres. Same terms as the CPU.
float wcRest(vec2 p){
  return ${Array.from({length:contactLimit},(_,i)=>'wcHead(p,waBody'+i+',waMove'+i+')').join('+')};
}
// Can a refracted ray leaving p reach an immersed hull before it passes
// beneath its draught? Miss distance of the hull axis from the horizontal
// track of the ray, with a margin for a bulging or leaning hull.
float wcReach(vec2 p,vec3 ray,vec4 body,vec4 pace){
  if(pace.w<=.0)return .0;
  float run=length(ray.xz);
  vec2 track=ray.xz/max(.0001,run);
  float span=body.w*run/max(.05,-ray.y);
  vec2 d=body.xy-p;
  float along=clamp(dot(d,track),.0,span);
  float miss=length(d-track*along);
  return 1.-smoothstep(body.z+.02,1.5*body.z+.06+.12*body.w,miss);
}
float wcCover(vec2 p,vec3 ray){
  return max(max(wcReach(p,ray,waBody0,waMove0),wcReach(p,ray,waBody1,waMove1)),max(wcReach(p,ray,waBody2,waMove2),wcReach(p,ray,waBody3,waMove3)));
}
// Capillary slope, newly entrained air and contact occlusion. Foam
// forms on the shoulders where the incident flow separates. Detached
// parcels continue in the advected contact field after the hull passes.
vec4 waHull(vec2 p,vec4 body,vec4 pace,float width){
  vec2 d=p-body.xy;
  float r=max(length(d),.0001);
  float gap=r-body.z;
  if(gap>.2||gap<-.012)return vec4(.0);
  vec2 n=d/r;
  float speed=length(pace.xy);
  float facing=dot(n,pace.xy)/max(.001,speed);
  float immersion=clamp(body.w/(.3*body.z),.0,1.)*pace.w;
  float climb=exp(-gap*gap*16000.)*.42;
  float lead=smoothstep(.05,.38,speed)*(.18+.82*smoothstep(-.35,.85,facing));
  float phase=gap*(330.+120.*(1.-facing*facing))+facing*1.3;
  float ripple=sin(phase)*exp(-gap*21.)*smoothstep(.0,.012,gap)*lead*.2;
  ripple*=1.-smoothstep(.005,.024,width);
  float band=clamp(.19*body.z,.006,.029);
  float seal=exp(-abs(gap)/(.57*band+width*.62));
  float flanks=1.-facing*facing;
  float shear=smoothstep(.094,.61,speed)*(.23+.35*max(.0,facing)+.62*flanks);
  float air=shear+.76*smoothstep(.05,.46,abs(pace.z));
  float apron=(gap-.38*band)/(band+width+.55*band*flanks);
  float stock=air*exp(-apron*apron)*(1.-smoothstep(.007,.041,width));
  return vec4(-n*(climb-ripple),stock,seal)*immersion;
}
// Deep-water ship waves behind a hull, metres. Transverse crests with
// k = g/UÂ², curved by stationary phase, inside the 19.5Â° Kelvin wedge and
// damped with distance. The 3.4 cm shallow-water grid cannot carry them.
float wcKelvin(vec2 p,vec4 body,vec4 pace){
  float speed=length(pace.xy);
  if(pace.w<=.0||speed<.1)return .0;
  vec2 s=-pace.xy/speed;
  vec2 d=p-body.xy;
  float along=dot(d,s);
  float side=dot(d,vec2(-s.y,s.x));
  float radius=body.z;
  if(along<.3*radius||along>1.2)return .0;
  float k=9.81/(speed*speed);
  float ratio=abs(side)/along;
  float wedge=1.-smoothstep(.27,.37,ratio);
  float transverse=sin(k*(along+.5*side*side/along));
  float divergent=sin(k*1.9*(abs(side)-.16*along))*smoothstep(.12,.33,ratio);
  float immersion=clamp(body.w/(.45*radius),.0,1.)*pace.w;
  float amplitude=.07*body.w*min(1.,speed*speed/.16)*immersion;
  float decay=exp(-along/(.18+.5*speed))*smoothstep(.3*radius,1.4*radius,along);
  return (transverse*.7+divergent*.55)*wedge*decay*amplitude;
}
vec4 waHullResponse(vec2 p,float width){
  vec4 result=vec4(.0);
  for(int i=0;i<int(waTouch.x);i++){
    vec4 body=waBody0;
    vec4 pace=waMove0;
    ${Array.from({length:contactLimit-1},(_,i)=>'if(i=='+(i+1)+'){body=waBody'+(i+1)+';pace=waMove'+(i+1)+';}').join('\n    ')}
    if(pace.w<=.0)continue;
    vec2 d=p-body.xy;
    float r=length(d);
    vec4 local=vec4(.0);
    if(width<.05&&r<body.z+.20)local=waHull(p,body,pace,width);
    if(r<5.*body.z+.008){
      vec2 e=vec2(.008,.0);
      vec2 head=vec2(wcHead(p+e,body,pace)-wcHead(p-e,body,pace),
                     wcHead(p+e.yx,body,pace)-wcHead(p-e.yx,body,pace));
      local+=vec4(head/.016,.0,.0);
    }
    // Outside the wedge all four derivative taps are zero. Test the
    // support including the stencil radius before tracing either crest.
    float speed=length(pace.xy);
    if(width<.03&&speed>=.1&&r<1.29){
      vec2 s=-pace.xy/speed;
      float along=dot(d,s);
      float side=abs(dot(d,vec2(-s.y,s.x)));
      if(along>.3*body.z-.004&&along<1.204&&side<.37*along+.006){
        vec2 e=vec2(.004,.0);
        vec2 wave=vec2(wcKelvin(p+e,body,pace)-wcKelvin(p-e,body,pace),
                       wcKelvin(p+e.yx,body,pace)-wcKelvin(p-e.yx,body,pace));
        float wavelength=.64049*speed*speed;
        float filterWeight=1.-smoothstep(.12,.42,width/wavelength);
        local+=vec4(wave*((1.-smoothstep(.008,.03,width))*filterWeight/.008),.0,.0);
      }
    }
    result=vec4(result.xy+local.xy,max(result.zw,local.zw));
  }
  return result;
}
vec2 waBedUV(vec2 p){
  vec2 q=(p-waSurvey.xy)*waSurvey.zw;
  return vec2(q.x,1.-q.y);
}
// Depth loads are unfiltered on both backends. Interpolate the height
// inside a continuous patch, while preserving discontinuities at rocks.
float waBedDepthAt(vec2 uv){
  vec2 grid=uv*waBedTexel.zw-vec2(.5);
  vec2 base=(floor(grid)+vec2(.5))*waBedTexel.xy;
  vec2 f=fract(grid);
  float a=read_waBedDepth(base);
  float b=read_waBedDepth(base+vec2(waBedTexel.x,.0));
  float c=read_waBedDepth(base+vec2(.0,waBedTexel.y));
  float d=read_waBedDepth(base+waBedTexel.xy);
  float range=max(max(a,b),max(c,d))-min(min(a,b),min(c,d));
  vec2 side=step(vec2(.5),f);
  float centre=mix(mix(a,b,side.x),mix(c,d,side.x),side.y);
  float filtered=mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
  return mix(filtered,centre,smoothstep(.03,.085,range*waVolume.x));
}
// Solve for the height of the actual topmost submerged receiver. Distinct
// camera and survey projections keep offscreen rays in the same world.
vec4 waBedHit(vec3 at,vec3 ray,float initial){
  if(waVolume.x<=0.||ray.y>=-.025)return vec4(0.);
  float travel=initial;
  vec3 hit=at+ray*travel;
  float trust=0.;
  for(int i=0;i<3;i++){
    vec2 uv=waBedUV(hit.xz);
    float d=waBedDepthAt(uv);
    if(waOpt.w>.5)d=1.-d;
    if(d>.9999)return vec4(0.);
    float y=waVolume.y-d*waVolume.x;
    float error=abs(y-hit.y);
    trust=waMargin(uv)*(1.-smoothstep(.032,.21,error))*smoothstep(.001,.024,at.y-y);
    travel=(at.y-y)/(-ray.y);
    hit=at+ray*travel;
  }
  return vec4(hit,trust*waMargin(waBedUV(hit.xz)));
}
// In a plunge pool the straight view often sees the side of a boulder
// while the transmitted ray misses it completely. Start from the water,
// never from that silhouette. Refine the first crossing of the bed.
vec4 waPoolHit(vec3 at,vec3 ray){
  if(ray.y>=-.025)return vec4(.0);
  float lo=.0;
  float limit=min(3.2,(waVolume.x+max(.0,at.y-waVolume.y))/(-ray.y));
  for(int i=1;i<=10;i++){
    float fi=float(i)*.1;
    float hi=limit*fi*fi;
    vec3 p=at+ray*hi;
    vec2 uv=waBedUV(p.xz);
    if(waMargin(uv)<=.0)return vec4(.0);
    float d=read_waBedDepth(uv);
    if(waOpt.w>.5)d=1.-d;
    float h=waVolume.y-d*waVolume.x;
    if(d<.9999&&p.y<=h){
      for(int k=0;k<6;k++){
        float mid=(lo+hi)*.5;
        vec3 q=at+ray*mid;
        float depth=waBedDepthAt(waBedUV(q.xz));
        if(waOpt.w>.5)depth=1.-depth;
        if(q.y<=waVolume.y-depth*waVolume.x)hi=mid;
        else lo=mid;
      }
      vec3 hit=at+ray*hi;
      return vec4(hit,waMargin(waBedUV(hit.xz))*smoothstep(.0,.017,hi));
    }
    lo=hi;
  }
  return vec4(.0);
}
// Refracted or reflected receiver on the opaque layer. March the metric ray
// from a surface point with quadratic spacing, refine the first crossing of
// the depth layer on its local tangent (secant) and keep it only where the
// sign below the level, the clip range, the foreground, the thickness of the
// overshoot and the depth residual agree. gap is the eye depth of the
// surface point minus the opaque depth behind it (negative in front).
// Returns receiver UV, its eye distance and the confidence.
vec4 waRefract(vec3 at,vec3 ray,float level,float path,float gap){
  if(gap>=.0)return vec4(.0);
  vec3 back=waFrame[2];
  float lastS=.0;
  float lastGap=gap;
  float reach=clamp(2.8*path,.05,4.);
  for(int i=0;i<6;i++){
    float f=(float(i)+1.)*.16666667;
    float s=reach*f*f;
    vec3 x=at+ray*s;
    vec2 q=waProject(x);
    bool clipped=min(min(q.x,q.y),min(1.-q.x,1.-q.y))<=.0;
    if(clipped){
      s=waLastVisible(at,ray,s);
      if(s<=lastS)return vec4(.0);
      x=at+ray*s;
      q=waProject(x);
    }
    float sceneZ=waDistance((floor(q/waClip.zw)+vec2(.5))*waClip.zw);
    float now=-dot(x-waEye.xyz,back)-sceneZ;
    if(now>.0){
      // A ray almost parallel to the layer cannot locate its crossing.
      if((now-lastGap)/max(.00001,s-lastS)<.03)return vec4(.0);
      float overshoot=now;
      float a=lastS;
      float ga=lastGap;
      float b=s;
      float gb=now;
      float hitS=s;
      vec2 hq=q;
      float hz=sceneZ;
      float residual=now;
      float kept=.0;
      // Regula falsi on the bracket: each step reuses the local tangent.
      // The Illinois weight stops one end from stalling on a curved layer;
      // the best evaluated point is kept.
      for(int k=0;k<5;k++){
        float trial=(a*gb-b*ga)/max(.00001,gb-ga);
        vec3 y=at+ray*trial;
        vec2 tq=waProject(y);
        float tz=waDistance((floor(tq/waClip.zw)+vec2(.5))*waClip.zw);
        float g=-dot(y-waEye.xyz,back)-tz;
        if(abs(g)<residual){residual=abs(g);hitS=trial;hq=tq;hz=tz;}
        if(g<.0){
          a=trial;ga=g;
          if(kept<.0)gb*=.5;
          kept=-1.;
        }else{
          b=trial;gb=g;
          if(kept>.0)ga*=.5;
          kept=1.;
        }
      }
      vec3 receiver=waEye.xyz+waView((floor(hq/waClip.zw)+vec2(.5))*waClip.zw)*hz;
      // Depth texels are point samples: allow their own footprint.
      float tolerance=.012+.035*hitS+2.*hz*waClip.w/max(.05,waLens.y);
      float trust=waMargin(hq)*smoothstep(.0,.015,level-receiver.y)*(1.-step(waClip.y*.995,hz));
      trust*=1.-smoothstep(tolerance,3.*tolerance,residual);
      // Overshooting far behind the layer means a thin foreground occluder.
      trust*=1.-smoothstep(.12+.4*s,.3+.8*s,overshoot)*smoothstep(.5*tolerance,2.*tolerance,residual);
      return vec4(hq,hz,trust);
    }
    if(clipped)return vec4(.0);
    lastS=s;
    lastGap=now;
  }
  return vec4(.0);
}
${shoreline}
// Foam grows into connected rafts first. Tiny caps break the film only
// where it is thinning. Average the radiance of two advected films rather
// than smearing cell coordinates across a chart reset or a steep roller.
vec4 waRollScales(vec2 q,float m){
  float raft=read_waNoise(q*vec2(.48,.35),max(.0,m-.5)).a;
  vec2 u=vec2(.78*q.x+.626*q.y,.78*q.y-.626*q.x);
  float thread=read_waNoise(u*vec2(1.37,2.24),max(.0,m+1.2)).a;
  vec2 skin=q+vec2(.023*(thread-.5),.037*(raft-.5));
  float lace=read_waNoise(skin*4.68,max(.0,m+1.91)).a;
  return vec4(raft,thread,lace,.0);
}
// Torn foam where a fall strikes its pool. The pool and the foot of the sheet
// cut the same pattern in the same chart (x, downstream minus height), so
// their line of contact disappears inside one mass. Both layers ride on one
// current: an opening travels and stretches with its parent.
vec4 waBoil(vec2 q,vec2 tilt,float white,float lod){
  float run=waChart.y;
  vec2 slow=vec2(.66*q.x,.25*(q.y-.72*run))+tilt;
  float slab=read_waNoise(slow,lod+.6).a;
  float tatter=read_waNoise(vec2(1.7*q.x+.17*q.y,.6*(q.y-.78*run))+.24*vec2(slab-.5),lod+.7).a;
  float relief=slab-read_waNoise(slow+vec2(.035,-.014)*sign(waSun.x+.001),lod+1.).a;
  float grain=read_waNoise(vec2(3.9*q.x-.4*q.y,1.25*(q.y-.84*run))+.3*vec2(tatter-.5),lod+1.8).a;
  float stock=.56*slab+.44*tatter;
  float cut=mix(.64,.33,smoothstep(.0,.6,white))-.2*smoothstep(.6,1.,white);
  // Some stretches of the edge are cut sharp, the others thin out.
  float soft=mix(.018,.1,smoothstep(.4,.62,slab));
  float cover=smoothstep(cut-soft,cut+soft,stock);
  float edge=cover*(1.-smoothstep(cut+.03,cut+.13,stock));
  return vec4(cover,edge*smoothstep(.3,.6,tatter),3.*relief+1.5*(tatter-.5)+.9*(grain-.5)-.9*clamp(stock-cut-.1,.0,.22),slab);
}
// Fresh foam is white all through and lit from every side. It has no facing.
vec3 waBoilTint(vec4 boil,vec3 normal,float direct,float white){
  float fresh=smoothstep(.5,.95,white);
  float lift=.5*dot(normalize(mix(normal,vec3(.0,1.,.0),fresh)),waSun.xyz)+boil.z+.2*fresh-.3;
  // Bend towards both ends. A hard limit leaves flat blue-grey cut-outs.
  float shade=.46+.06*fresh+.74*lift/sqrt(1.+2.5*lift*lift);
  vec3 body=waSky.rgb*(.11+.28*shade)+waTone.rgb*.36+waLight.xyz*(.19*shade*direct);
  return mix(body,waSky.rgb*.49+waLight.xyz*(.1+.54*direct),boil.y);
}
vec4 waRollPores(vec2 q,vec4 s,float m){
  vec2 skin=q+vec2(.023*(s.y-.5),.037*(s.x-.5));
  return read_waBubbles(skin*6.13,max(.0,m+2.49));
}
vec4 waRollCover(vec4 s,vec4 pores,float air,float m){
  float raft=s.x;
  float thread=s.y;
  float lace=s.z;
  // Broad rafts and streaks decide where water shows. The lace and the
  // pores are a close-up matter and leave first with the distance.
  float close=1.-smoothstep(-1.2,1.1,m);
  float cracks=(raft-.5)*2.1+(thread-.5)*.7+(lace-.5)*.36*close;
  float stock=air*.84+cracks-.08;
  float islands=smoothstep(.22,.82,stock);
  float ends=smoothstep(.15,.55,stock+.54*(lace-.5));
  float opacity=mix(.26*ends,.928,islands);
  float hole=pores.r*(1.-.43*smoothstep(.45,1.16,stock))*(.71+.67*thread)*(.2+.6*close);
  float bubbles=clamp(1.-.87*hole+.14*pores.g+.085*(pores.a-.5),.0,1.);
  float cover=smoothstep(.006,.22,air)*opacity*bubbles;
  float scatter=.56+.115*(1.-close)+.32*raft+.32*thread+mix(.12,.35,close)*lace+.21*pores.g-.18*hole;
  return vec4(cover,scatter,thread,lace);
}
vec4 waRollFilm(vec2 q,float air,float pixel){
  float m=log2(max(.001,pixel*256.));
  vec4 s=waRollScales(q,m);
  return waRollCover(s,waRollPores(q,s,m),air,m);
}
// Exchange two material charts in the structure, ahead of the thresholds.
// A mix of finished films shows both at once and reads as a frame step.
vec4 waRollPair(vec2 q,vec2 r,float w,float air,float pixel){
  float m=log2(max(.001,pixel*256.));
  float v=1.-w;
  float norm=1./sqrt(w*w+v*v);
  vec4 a=waRollScales(q,m);
  vec4 b=waRollScales(r,m);
  vec4 mean=vec4(.5);
  vec4 s=mean+((a-mean)*w+(b-mean)*v)*norm;
  vec4 centre=vec4(.28,.231,.231,.569);
  vec4 pores=centre+((waRollPores(q,a,m)-centre)*w+(waRollPores(r,b,m)-centre)*v)*norm;
  return waRollCover(s,clamp(pores,vec4(.0),vec4(1.)),air,m);
}
// The HDR sheet stores a quarter-metre sector alongside the aeration.
// The small remainder has enough precision even at a submerged lens.
vec4 waReadSheet(vec2 uv){
  if(waChart.x>1.5&&waChart.x<2.5&&waChart.w>1.5){
    vec2 sampleUV=(floor(uv/waClip.zw)+vec2(.5))*waClip.zw;
    vec4 hit=read_waSheet(sampleUV,.0);
    float tile=floor(hit.z);
    return vec4(hit.xy,clamp((hit.z-tile)/.875,.0,1.),hit.w+.25*tile);
  }
  return read_waSheet(uv,.0);
}
${immersion}
${shorePonds}
vec2 waWashUV(vec2 tile){
  return vec2(tile.x,(clamp(tile.y,.0,1.)*waWashState.x+1.)/(2.*waWashState.x+4.));
}
// Sand the run-out has reached: darker, with a sheen at grazing angles.
vec3 waSoaked(vec3 rgb,vec3 ground,vec3 view,float covered){
  float wet=1.-smoothstep(.0,.24,ground.y-waEye.w);
  if(waWashBox.z>.0){
    vec2 tile=(ground.xz-waWashBox.xy)*waWashBox.zw;
    wet=mix(wet,read_waBank(waWashUV(tile),.0).b,waMargin(tile));
  }
  vec3 shine=waSkyLight(reflect(view,vec3(0.,1.,0.)),2.);
  float glancing=waFresnel(clamp(-view.y,.0,1.));
  return mix(rgb,mix(rgb*.51,shine,glancing*.71),max(wet,covered));
}
// Is there water in front of what a neighbouring texel shows?
float waVeiled(vec2 q,float z,float wetSide){
  float d=waDistance(q);
  if(d<z*1.02)return 0.;
  float y=waEye.y+waView(q).y*d-waEye.w;
  if(wetSide>.5)return step(.03,y);
  if(y<.0)return 1.;
  if(waMedium.w>.5){
    float s=read_waSheetDepth(q);
    if(waOpt.w>.5)s=1.-s;
    if(s<1.&&waClip.x/((1.-s)+s*(waClip.x/waClip.y))<d)return 1.;
  }
  return 0.;
}
// Samples blend the rim of a leaf with the bare bed behind it, or from below with
// the raw sky, before any water is drawn: a dark, sandy or blue outline. Take the colour one texel further in.
vec3 waInset(vec2 uv,float z,float wetSide,vec3 opaque){
  vec2 e=waClip.zw;
  vec2 k=vec2(waVeiled(uv-vec2(e.x,.0),z,wetSide)-waVeiled(uv+vec2(e.x,.0),z,wetSide),
    waVeiled(uv-vec2(.0,e.y),z,wetSide)-waVeiled(uv+vec2(.0,e.y),z,wetSide));
  if(dot(k,k)<.5)return opaque;
  vec2 q=uv+k*e;
  if(abs(waDistance(q)-z)>z*.05)return opaque;
  return read_waColour(q,0.).rgb;
}
vec3 waComposite(vec2 uv,float wetSide,float crossing,float mode){
  vec3 start=waEye.xyz;
  vec3 sight=waView(uv);
  vec3 view=normalize(sight);
  float z=waDistance(uv);
  vec3 opaque=read_waColour(uv,0.).rgb;
  vec3 base=start+sight*z;
  if(waTransit.w>.5&&(wetSide>.5||base.y>waEye.w))opaque=waInset(uv,z,wetSide,opaque);
  if(wetSide>.5){
    float exitDistance=crossing*length(sight);
    if(waPort.x<=0.){
      exitDistance=waClip.y+1.;
      float rise=view.y-dot(view.xz,waSection.xy);
      if(rise>.00001)exitDistance=max(.0,(waMedium.x-start.y)/rise);
      if(waMedium.w>.5&&waChart.x>.5){
        float surfaceZ=read_waSheetDepth(uv);
        if(waOpt.w>.5)surfaceZ=1.-surfaceZ;
        exitDistance=length(sight)*waClip.x/((1.-surfaceZ)+surfaceZ*(waClip.x/waClip.y));
      }
    }
    return waDive(start,view,z*length(sight),opaque,exitDistance,mode,uv);
  }
  // A dry receiver sees declared occluders along the straight sun path.
  // Submerged receivers are lit through their refracted entry below.
  if(waOccU0.w>.5&&z<waClip.y*.99&&base.y>=waEye.w)
    opaque=waShaded(opaque,waSunOpen(base,waSun.xyz,.0005,80.,z*waClip.w*2.));
  opaque=waWetGround(opaque,base,view);
  if(waShoreState.x>.5){
    // A retained pond lies above the stream level: it is hit first and
    // hides the stream plane below its own surface.
    // A descending ray always meets the higher pond plane first.
    vec4 pond=waPonds(opaque,start,sight,view,base,z);
    if(pond.a>.0)return pond.rgb;
  }
  vec4 interfaceHit=waInterface(start,sight);
  float level=waEye.w;
  if(interfaceHit.w>=.0)level=start.y+interfaceHit.x*sight.y;
  float range=interfaceHit.x;
  vec3 up=normalize(vec3(-interfaceHit.y,1.,-interfaceHit.z));
  float density=waTone.a;
  float aeration=0.;
  float masked=0.;
  float materialUV=1.;
  float innerExit=.0;
  float exitTrust=.0;
  if(waPort.x>.0){
    range=crossing;
    if(range>=z||range>=waClip.y*.995)return waDry(opaque,mode);
    level=start.y+range*sight.y;
  }
  if(waMedium.w>.5){
    float d=read_waSheetDepth(uv);
    if(waOpt.w>.5)d=1.-d;
    float sheetRange=waClip.x/((1.-d)+d*(waClip.x/waClip.y));
    if(d<1.&&(waMedium.w>1.5||waOptions.x<-.5||sheetRange<range)){
      masked=1.;
      range=sheetRange;
      if(range>=z){
        if(waVolume.z>.5)return waSoaked(opaque,base,view,.0);
        return opaque;
      }
      level=start.y+range*sight.y;
      vec4 encoded=waReadSheet(uv);
      materialUV=encoded.w;
      vec2 oct=encoded.xy*2.-vec2(1.);
      float ny=1.-abs(oct.x)-abs(oct.y);
      if(ny<0.)oct=(vec2(1.)-abs(oct.yx))*(step(vec2(0.),oct)*2.-1.);
      up=normalize(vec3(oct.x,ny,oct.y));
      // The interpolated normal can turn away slightly before the
      // triangle at a silhouette. Flipping it then exposes a streak
      // of the dark underside of the wave against the bright horizon.
      float away=dot(up,view);
      if(away>.0){
        if(waChart.x>1.5&&waChart.x<2.5&&away<.64)up=normalize(up-view*away);
        else up=-up;
      }
      aeration=encoded.z;
      if(waChart.x>1.5&&waChart.x<2.5&&waChart.w>.5){
        float rearRange=.0;
        if(waChart.w>1.5){
          vec4 rear=read_waRays(uv,.0);
          rearRange=rear.x;
          // The back intersection disappears at a tangent. Fade the
          // chord there so a silhouette cannot slice through the tube.
          exitTrust=smoothstep(.03,.38,rear.y)*smoothstep(.75,1.,-rear.w);
        }
        else{
          exitTrust=1.;
          float rearDepth=read_waBedDepth(uv);
          if(waOpt.w>.5)rearDepth=1.-rearDepth;
          if(rearDepth<1.)rearRange=waClip.x/((1.-rearDepth)+rearDepth*(waClip.x/waClip.y));
        }
        if(rearRange>range+.002&&rearRange<z){
          innerExit=length(sight)*(rearRange-range);
          float rearY=start.y+sight.y*rearRange;
          exitTrust*=smoothstep(-.06,.12,min(rearY,level)-waEye.w)*
            smoothstep(.002,.045,innerExit)*(1.-smoothstep(.38,1.63,innerExit));
        }else exitTrust=.0;
      }
    }else if(waMedium.w>1.5)return opaque;
  }
  if(range>waClip.y||range>z+.08)return waDry(opaque,mode);
  vec3 at=start+sight*range;
  vec2 p=at.xz;
  float width=min(.85,range*waClip.w/(max(.04,-view.y)*waLens.y));
  float lod=max(0.,log2(max(.001,width*21.)));
  vec4 field=waSite(p);
  vec2 flow=field.xy;
  if(interfaceHit.w>=.0&&(masked<.5||waChart.x<1.5)){
    if(interfaceHit.w<.5)flow+=waCurrent0.xy;
    else if(interfaceHit.w<1.5)flow+=waCurrent1.xy;
    else if(interfaceHit.w<2.5)flow+=waCurrent2.xy;
    else flow+=waCurrent3.xy;
  }
  float speed=length(flow);
  vec4 weather=waLocalWeather(p);
  float wind=weather.x;
  float rain=weather.z;
  float t=waClock.x;
  float curtain=.0;
  float curtainCover=1.;
  float poolFilm=.0;
  float curl=.0;
  float beach=.0;
  vec4 parcels=vec4(.0);
  float travel=.0;
  vec2 materialPoint=p;
  if(masked>.5&&waChart.x>.5){
    // On a falling jet this coordinate is the time since launch. On
    // a breaker it is the unrolled station along the folded face.
    if(waChart.x<1.5){
      travel=(materialUV-.15)/.62;
      float late=max(.0,travel-.5);
      travel=min(travel,.5)+late/max(.01,1.-late/.3);
      if(materialUV<.65){
        curtainCover=min(1.,aeration/.37);
        aeration=max(.0,(aeration-.37)/.63);
        curtain=smoothstep(-.04,.134,travel);
        materialPoint=mix(p,vec2(p.x,1.92*travel-.20),smoothstep(-.16,.0,travel));
      }else{
        poolFilm=1.;
        // This surface dips in and out of the still pool it stands in. Level
        // it where they cross, or every crossing draws the edge of a lens.
        if(waReservoirDepth.x>.0)up=normalize(mix(vec3(.0,1.,.0),up,smoothstep(.0,.045,at.y-waPlume.z)));
      }
    }else if(waChart.x<2.5){
      curl=1.;
      materialPoint=vec2(p.x,waChart.w>1.5?materialUV:materialUV*10.-7.);
      if(waWashBox.z>.0){
        vec2 tile=(p-waWashBox.xy)*waWashBox.zw;
        beach=waMargin(tile)*smoothstep(.0,.12,tile.y);
        vec2 st=waWashUV(tile);
        flow=vec2(flow.x,mix(flow.y,read_waBank(st,.0).a*.23,beach));
        parcels=read_waBank(st+vec2(.0,.5),.0);
      }
    }
    float projected=range*waClip.w/(max(.18,abs(dot(up,view)))*waLens.y);
    width=mix(width,projected,max(curtain,curl));
    lod=max(.0,log2(max(.001,width*21.)));
  }
  vec2 drift=waPhase.zw;
  float calm=.0;
  if(waPort.x>.0)calm=1.-smoothstep(.045,.65,abs(view.y));
  // Integrate unresolved slopes before they can fling the reflected
  // direction between opposite sides of a tree against a bright sky.
  float shortLod=lod;
  if(waPort.x>.0)shortLod=max(lod,.14+.39*calm);
  vec4 swell=waWindBand(materialPoint-drift,waBandA,waTiles.x,max(.04*calm,lod-1.8),waTurnA);
  vec4 ripple=waMoving(materialPoint,flow,shortLod);
  float arcCover=.0;
  if(curl>.5){
    arcCover=max(1.-smoothstep(.37,.95,abs(up.y)),smoothstep(.12,.48,at.y-waEye.w))*(1.-beach);
    swell=mix(waSample(p-drift,waBandA,waTiles.x,max(.0,lod-1.8)),swell,arcCover);
    ripple=mix(waMoving(p,flow,shortLod),ripple,arcCover);
  }
  // The straight ray can cross the horizon halfway up an overturned
  // face. Its sky depth is not a shore. Let waves attenuate only where
  // the actual sheet approaches solid geometry.
  float clearance=level-base.y;
  if(curl>.5)clearance=max(clearance,(z-range)*.23);
  float shore=smoothstep(.0,.13,clearance);
  vec4 history=vec4(0.);
  vec2 response=vec2(0.);
  vec2 hUV=(p-waBounds.xy)*waBounds.zw;
  float available=waMargin(hUV);
  if(waDynamics.x>.0&&available>.0){
    history=read_waHistory(hUV,0.)*available;
    vec2 dx=vec2(waDynamics.x,.0);
    vec2 dz=vec2(.0,waDynamics.y);
    float ax=read_waHistory(hUV+dx,0.).x-read_waHistory(hUV-dx,0.).x;
    float az=read_waHistory(hUV+dz,0.).x-read_waHistory(hUV-dz,0.).x;
    response=vec2(ax,az)*waDynamics.zw*(.5*available);
  }
  float hullRest=.0;
  if(waTouch.x>.5&&(waPort.x<=.0||mode==1.||mode==17.))hullRest=wcRest(p);
  vec4 rest=vec4(.0,.0,.0,1.);
  float pile=.0;
  if(masked<.5)rest=waRestAt(p);
  else if(waChart.x>2.5){
    vec4 stone=waRestAt(p);
    rest.w=stone.w;
    pile=stone.x;
  }
  float height=history.x+hullRest+rest.x*waOpt.y+(swell.z*(.00032+.00038*wind)+ripple.z*.00012)*waOpt.y*shore;
  float shift=clamp(height/min(-.012,dot(sight,up)),-.32,.32);
  if(waPort.x<=.0)range+=shift*(1.-masked);
  at=start+sight*range;
  float raw=at.y-base.y;
  if(waPort.x>.0){
    float wall=smoothstep(.02,.24,z-range);
    raw=max(raw,.23*wall*(1.-smoothstep(.0,.24,-view.y)));
    shore=smoothstep(.0,.13,raw);
  }
  if(masked>.5)raw=max(raw,(z-range)*.23);
  if(raw<-.008)return waDry(opaque,mode);
  p=at.xz;
  float broken=max(aeration,smoothstep(.22,1.14,speed));
  float agitation=weather.y+rain*.34+.47*broken;
  vec2 slope=swell.xy*(.26+.57*wind)+ripple.xy*(.49+.76*agitation);
  if(waPort.x>.0)slope=mix(slope,swell.xy*(.255+.36*wind)+ripple.xy*(.42+.41*agitation),.5+.47*calm);
  float microLod=max(.0,log2(max(.001,width*83.)));
  if(curl>.5)microLod=max(microLod,.54);
  if(waPort.x>.0)microLod=max(microLod,.4+calm*.58);
  vec4 fine=vec4(0.);
  if(waTiles.z>0.)fine=waSample(materialPoint+drift*.13+waGrain.xy,waBandC,waTiles.z,microLod);
  else fine=waSample(materialPoint*2.83+drift*.96+waGrain.zw,waBandB,waTiles.y,lod+.72);
  float fineGain=.125+.24*agitation;
  if(waPort.x>.0)fineGain*=.72-.33*calm;
  slope+=fine.xy*(fineGain*(1.-smoothstep(.013,.083,width)));
  if(waFetch.z>.0)slope*=.31+.83*smoothstep(.0,1.08,weather.y+.28*rain);
  if(curl>.5){
    float ridge=read_waNoise(materialPoint*vec2(1.05,.74),lod+.29).a;
    float fold=read_waNoise(vec2(materialPoint.y+.38*materialPoint.x,-materialPoint.x)*1.28,lod+.34).a;
    slope=slope*(1.15+.19*aeration)+vec2(ridge-.5,fold-.5)*(.105+.29*aeration)*arcCover;
  }
  float rainRim=0.;
  float falling=curtain;
  vec2 chute=vec2(p.x,travel-waChart.y);
  float veilNoise=0.;
  float atomized=.0;
  float strands=.0;
  if(falling>.001){
    float tongue=read_waNoise(chute*vec2(.61,.44),lod).a-.5;
    vec2 slip=chute+vec2(.13*tongue,.082*tongue+.024*ripple.x);
    // The faster the water falls, the longer the eye smears its threads.
    float smear=smoothstep(.08,.42,travel);
    float fibre=read_waNoise(slip*vec2(2.74,.94),lod+.3+.35*smear).a;
    float tear=read_waNoise(vec2(.84*slip.x+.29*slip.y,slip.y-.21*slip.x)*2.12,lod+.24).a;
    veilNoise=clamp(.24*tongue+.66*fibre+.34*tear,.0,1.);
    strands=read_waNoise(slip*vec2(6.6,2.1),lod+.78+.6*smear).a;
    float breaks=smoothstep(.22,.79,.43*fibre+.37*tear+.32*strands+.23*tongue);
    curtainCover=smoothstep(.02,.94,curtainCover+(breaks-.57)*4.*curtainCover*(1.-curtainCover));
    atomized=smoothstep(.26,1.02,.52*aeration+.38*veilNoise+.22*tear+.21*tongue+.19*(strands-.44));
    slope=mix(slope,vec2(.42*(fibre-.5)+.22*tongue,.19*(tear-.5))+ripple.xy*.24,falling);
  }
  if(width<.063&&(rain>.001||waMedium.z>.5)){
    vec2 rings=waPulse(p,waHitA,width)+waPulse(p,waHitB,width)+waPulse(p,waHitC,width);
    rings+=waPulse(p,waHitD,width)+waPulse(p,waHitE,width)+waPulse(p,waHitF,width);
    if(waDynamics.x>0.)rings*=1.-.32*available;
    if(rain>.001){
      vec3 wet=waDrops(p*2.75,t*1.83,width);
      wet+=waDrops(vec2(.6*p.x+.8*p.y,.8*p.x-.6*p.y)*4.7,t*2.24,width);
      rings+=wet.xy*rain*.52;
      rainRim=wet.z*rain;
    }
    slope+=rings;
  }
  if(waReservoirDepth.x>.0&&waPlume.w>.001&&falling<.001&&abs(at.y-waPlume.z)<.4)slope+=.44*waFallRings(p,width);
  slope+=response;
  vec4 hull=vec4(.0);
  if(waTouch.x>.5)hull=waHullResponse(p,width);
  slope+=hull.xy;
  float cap=1.-smoothstep(.023,.38,width);
  slope*=mix(.32,1.,cap)*mix(.21,1.,shore);
  vec4 bank=waBeach(p);
  slope*=mix(.48,1.,smoothstep(.0,.32,bank.x));
  float foamPixel=min(width,range*waClip.w*3.1);
  vec2 streak=waTraces(p,foamPixel);
  slope+=waContactSlope(p,bank,width,field,streak,rest);
  float rimAir=hull.z*smoothstep(-.005,.014,raw);
  streak=max(streak,vec2(.87,.64)*rimAir);
  vec3 wrinkle=vec3(slope.x,0.,slope.y);
  if(waChart.x>.5&&masked>.5){
    vec3 along=normalize(vec3(.00001,-up.z,up.y));
    vec3 across=cross(up,along);
    wrinkle=across*slope.x+along*slope.y;
  }
  vec3 normal=normalize(up-wrinkle*waOpt.y);
  vec3 mirror=reflect(view,normal);
  float face=clamp(dot(-view,normal),.0,1.);
  vec3 down=refract(view,normal,.7501875);
  // Metric search for the refracted receiver on the opaque layer. Where it
  // fails, the offset is withdrawn to the pixel's own submerged point;
  // positions are never interpolated towards a dry foreground.
  float depth=clamp(raw,.0,7.);
  if(exitTrust>.0)depth=mix(depth,min(depth,innerExit*max(.37,-down.y)),exitTrust);
  float path=depth/max(.37,-down.y);
  vec4 seen=waRefract(at,down,level,path,range-z);
  vec2 bent=seen.xy;
  // That search looks for a bed below the level. Behind a falling sheet it
  // would cut whatever stands there off at the height of the film.
  float trust=seen.w*smoothstep(.0,.052,raw)*(1.-falling);
  vec3 receiver=base;
  float hitDepth=depth;
  float extent=.0;
  if(seen.w>.0){
    vec3 hit=start+waView(bent)*seen.z;
    receiver=mix(base,hit,smoothstep(.0,.35,seen.w));
    hitDepth=at.y-hit.y;
    extent=length(bent-uv);
  }else bent=uv;
  // A refracted screen sample on the far side of the silhouette can
  // jump between the rock face and the gravel. Reject that colour
  // according to its world distance from the transmitted ray.
  float contactZone=.0;
  if(waBankBounds.z>.0&&bank.x<.49){
    contactZone=1.-smoothstep(.07,.49,abs(bank.x));
    float miss=length(receiver-at-down*(hitDepth/max(.37,-down.y)));
    float feasible=1.-smoothstep(.021+.029*path,.078+.19*path,miss);
    trust*=mix(1.,feasible,contactZone*smoothstep(.04,.16,abs(view.y)));
  }
  vec3 bed=mix(opaque,read_waColour(bent,0.).rgb,trust);
  depth=mix(depth,hitDepth,trust);
  path=depth/max(.37,-down.y);
  // The search validates its receiver, so a long screen offset stays usable.
  float lightingTrust=trust*(1.-smoothstep(.45,.6,extent));
  float viaSurvey=.0;
  // A lower pool can use the bed survey below the sill. The free nappe
  // and its elevated approach see the exposed ledge instead.
  bool suspended=masked>.5&&waChart.x>.5&&waChart.x<1.5&&poolFilm<.5;
  if(waVolume.x>.0&&lightingTrust<.999&&depth<3.6&&!suspended){
    vec4 survey;
    if(poolFilm>.5)survey=waPoolHit(at,down);
    else survey=waBedHit(at,down,path);
    float blend=survey.w*(1.-lightingTrust);
    // The bed survey predates moving contacts. Where a refracted ray can
    // reach an immersed hull, keep the colour the camera actually saw.
    if(waTouch.x>.5)blend*=1.-wcCover(at.xz,down);
    blend*=mix(1.,smoothstep(.013,.083,raw),contactZone);
    if(waReservoirDepth.x>.0&&interfaceHit.w>=.0){
      // One survey serves basins one above the other. A bed far below the
      // floor of this one belongs to the pool underneath.
      float own=interfaceHit.w<.5?waReservoirDepth.x:interfaceHit.w<1.5?waReservoirDepth.y:interfaceHit.w<2.5?waReservoirDepth.z:waReservoirDepth.w;
      if(own>.0)blend*=1.-smoothstep(.08,.2,at.y-survey.y-own);
    }
    if(blend>.0){
      bed=mix(bed,read_waBed(waBedUV(survey.xz),0.).rgb,blend);
      depth=mix(depth,at.y-survey.y,blend);
      path=depth/max(.37,-down.y);
      if(blend>.5){
        receiver=survey.xyz;
        hitDepth=at.y-survey.y;
      }
      lightingTrust=max(lightingTrust,blend);
      viaSurvey=blend;
    }
  }
  float floorLight=lightingTrust;
  if(waReservoirDepth.x>.0&&interfaceHit.w>=.0&&lightingTrust<.999&&!suspended){
    vec4 floorHit=vec4(.0);
    if(interfaceHit.w<.5)floorHit=waFloorHit(at,down,base,waBox0,waPlane0,waCurrent0,waReservoirDepth.x);
    else if(interfaceHit.w<1.5)floorHit=waFloorHit(at,down,base,waBox1,waPlane1,waCurrent1,waReservoirDepth.y);
    else if(interfaceHit.w<2.5)floorHit=waFloorHit(at,down,base,waBox2,waPlane2,waCurrent2,waReservoirDepth.z);
    else floorHit=waFloorHit(at,down,base,waBox3,waPlane3,waCurrent3,waReservoirDepth.w);
    float fill=floorHit.w*(1.-lightingTrust);
    receiver=mix(receiver,floorHit.xyz,fill);
    path=mix(path,length(floorHit.xyz-at),fill);
    // Nobody has seen that spot of the bed: the pixel's own colour, far from it,
    // belongs to a pier or a shadow behind it and would print their outline on the water.
    // Grey stone under this sky and sun holds for the whole reservoir.
    float strange=smoothstep(.3,1.1,length(base-floorHit.xyz));
    bed=mix(bed,waSky.rgb*.13+waLight.xyz*.15,fill*strange);
    floorLight=max(floorLight,fill*strange);
  }
  // Occluders shade the glint and the sunlit upper water column here.
  float openAt=1.;
  if(waOccU0.w>.5)openAt=waSunOpen(at,waSun.xyz,.0005,80.,width);
  float direct=clamp(waSun.w*field.a*smoothstep(.0,.08,waSun.y)*(1.-.91*rain),.0,1.)*openAt*weather.w;
  float lightLevel=level;
  if(waPort.x>.0)lightLevel=waEye.w;
  float footprint=min(width,(range+path)*waClip.w*1.6);
  // Sunlight is traced back from the actual receiver to its own entry.
  // Visibility, caustics and the extinction of both legs share that point.
  vec2 entry=waEntry(receiver,lightLevel);
  float open=waSunReachAt(receiver,entry,lightLevel,footprint);
  float focus=waIrradianceAt(receiver,entry,lightLevel,footprint)*floorLight*cap*open;
  vec3 loss=waExtinction();
  vec3 trans=exp(-loss*path)*waLightLeg(receiver,entry,lightLevel,open,focus);
  vec3 veil=waTone.rgb*(.43+.64*field.a*openAt)*(1.-exp(-path*(density+.57)));
  // The sand under the film is as dark as the wet sand beside it. Deeper
  // water fills with its own light and hides that difference.
  bool washed=waVolume.z>.5&&curl>.5;
  if(washed){
    bed*=mix(.51,1.,smoothstep(.04,.55,depth));
    opaque=waSoaked(opaque,base,view,smoothstep(-.004,.002,raw));
  }
  vec3 inside=bed*trans+veil;
  if(curl>.5){
    // At the lip, the straight-ahead background can be tens of metres
    // away in air. Fade that fallback into scattered light as the trace
    // leaves valid seabed pixels. Keep real refractions at full weight.
    float elevated=smoothstep(.018,.28,at.y-waEye.w);
    float horizonMiss=(1.-lightingTrust)*smoothstep(.72,2.4,z-range);
    float throughAir=horizonMiss*elevated;
    vec3 fill=waTone.rgb*(.82+.53*openAt*field.a);
    inside=mix(inside,fill,throughAir);
  }
  if(waPlume.w>.001&&falling<.1)inside=waAerated(inside,at,down,path,waClip.w/max(.001,waLens.y));
  if(exitTrust>.0){
    // A plunging tip can end in air before reaching the seabed. Integrate
    // extinction to that exit and light the thin sheet from behind.
    float thickness=innerExit*max(.24,abs(dot(up,view)));
    vec3 through=exp(-loss*thickness);
    vec3 skylit=waSky.rgb*(.18+.32*max(.0,dot(-up,waSun.xyz)));
    vec3 glass=through*mix(skylit,waTone.rgb,.51)+(vec3(1.)-through)*waTone.rgb;
    inside=mix(inside,glass,.82*exitTrust*(1.-smoothstep(.25,1.8,thickness)));
    path=mix(path,min(path,innerExit),exitTrust);
  }
  float silt=0.;
  if(waOptions.w>0.&&waMedium.z>0.){
    vec2 soil=mix(base.xz,receiver.xz,trust);
    float grit=read_waNoise(soil*.59-flow*.02,lod).a;
    float dust=waBedDust(soil,flow);
    silt=(1.-exp(-dust*(.84+2.6*grit)))*waOptions.w;
    inside=mix(inside,vec3(.22,.15,.074)*(.43+.69*direct),silt);
  }
  float fresnel=waFresnel(face);
  vec3 sky=waSkyLight(mirror,min(4.,.27+.85*lod+.2*wind));
  float reflectLod=.31+.76*calm+.49*lod;
  float nearby=waPort.y>.5?smoothstep(.075,.21,start.y-waEye.w):1.;
  float probeShare=.0;
  float localShare=.0;
  if(waPort.y>.5){
    vec3 aerial=normalize(vec3(mirror.x,.5*(mirror.y+sqrt(mirror.y*mirror.y+.00081)),mirror.z));
    probeShare=1.-smoothstep(.13,.41,abs(start.y-waEye.w));
    sky=mix(sky,waCanopy(aerial,reflectLod),probeShare);
  }
  vec3 reflection=sky;
  float occlusion=0.;
  if(waOptions.z>.5){
    // Project the specular ray into the reflected camera. Estimate a
    // shorter lever arm beside nearby banks than on the open lake.
    float mirrorLength=min(16.,(.62+.52*range)/max(.23,mirror.y));
    vec3 destination=at+mirror*mirrorLength;
    destination=vec3(destination.x,2.*waEye.w-destination.y,destination.z);
    vec2 q=waProject(destination);
    float cover=waMargin(q)*smoothstep(-.13,.027,mirror.y);
    cover*=nearby;
    // A reflected camera clipped at mean level cannot see through the
    // next crest. Resolve grazing rays against the filtered sky instead
    // of flashing a row of exposed seabed across the horizon.
    if(curl>.5)cover*=smoothstep(.012,.148,mirror.y)*(1.-smoothstep(12.,38.,range));
    float levelOfDetail=.0;
    if(waFilter.w>.0&&(waPort.x>.0||curl>.5))levelOfDetail=clamp(reflectLod+.58*log2(waFilter.w/395.),.97,4.2);
    vec3 shoreLight=read_waMirror(vec2(q.x,1.-q.y),levelOfDetail).rgb;
    reflection=mix(sky,shoreLight,cover);
    occlusion=cover*(1.-smoothstep(.04,.37,dot(shoreLight,vec3(.25,.65,.1))));
    localShare=cover;
  }else if(nearby>.0){
    vec4 local=waTrace(at,mirror,range,level);
    float weight=local.a*nearby;
    reflection=mix(sky,local.rgb,weight);
    occlusion=weight;
    localShare=weight;
  }
  float cosine=clamp(dot(mirror,waSun.xyz),.0,1.);
  // Convolve bright highlights with the angular footprint. Preserve
  // integrated energy when broadening subpixel sun glints.
  float variance=.0;
  if(waPort.x>.0||curl>.5)variance=.000025+.000046*calm+.00039*smoothstep(.006,.091,width);
  float broad=910./(.45+agitation);
  float sharp=6700./(.38+agitation);
  float aWidth=1./(1.+broad*variance);
  float bWidth=1./(1.+sharp*variance);
  float spec=pow(cosine,broad*aWidth)*(.72*aWidth)+pow(cosine,sharp*bWidth)*(9.*bWidth);
  // The cushion at a stone is a lens: one smooth slope turns the sun into a
  // blank white crescent. Keep a sheen where the water presses on stone.
  if(waRest.x>.0)spec/=1.+3.4*spec;
  vec3 lit=mix(inside,reflection,fresnel);
  if(curl>.5){
    // Rays reflected down by an overturned sheet see the inner face and
    // the pool. Occluded light is strongest inside the hollow.
    float back=smoothstep(.035,.34,at.y-waEye.w)*(1.-smoothstep(.0,.69,normal.y));
    float lower=1.-smoothstep(-.47,.015,mirror.y);
    vec3 shaded=inside*(1.-.33*back)+waTone.rgb*(.056+.19*max(.0,dot(-normal,waSun.xyz)));
    vec3 underside=mix(waTone.rgb*.49,inside,.49)*(1.-.51*back);
    lit=mix(shaded,mix(reflection,underside,lower),fresnel);
  }
  lit+=waLight.xyz*spec*direct*(.58+.33*agitation)*(1.-.87*occlusion);
  if(waDynamics.x>.0&&waOptions.w>0.){
    vec2 sampleUV=(receiver.xz-waBounds.xy)*waBounds.zw;
    float cloud=read_waHistory(sampleUV,0.).w*waMargin(sampleUV)*waOptions.w;
    lit=mix(lit,vec3(.21,.135,.062)*(.5+.75*direct),cloud*(1.-fresnel));
    silt=max(cloud,silt);
  }
  lit=mix(lit,waSky.rgb*.43+reflection*.48,clamp(rainRim*.26,.0,.41)*shore);
  if(falling>.0){
    vec3 stream=mix(waTone.rgb*(.69+atomized),reflection,.095+.14*veilNoise);
    // A thin film only shifts what stands behind it.
    vec2 through=clamp(uv+(transpose(waFrame)*(normal-up)).xy*waLens.xy*(.06/max(.2,range)),waClip.zw*.5,vec2(1.)-waClip.zw*.5);
    if(waDistance(through)<range)through=uv;
    vec3 behind=read_waColour(through,0.).rgb;
    // The opaque layer knows no pool. Looking down through a fraying end one
    // sees its surface, not the dry ground below it.
    float pool=(waPlume.z-start.y)/min(-.00001,sight.y);
    float over=step(sight.y,-.00001)*step(range,pool)*step(.0001,waPlume.w)*smoothstep(.0,.04,z-pool);
    if(over>.0){
      vec3 mirrored=mix(waTone.rgb*1.1+waSky.rgb*.09,waSkyLight(reflect(view,vec3(.0,1.,.0)),2.),(.4*waFresnel(clamp(-view.y,.0,1.))));
      behind=mix(behind,mirrored,over);
      opaque=mix(opaque,mirrored,over);
    }
    float voidSide=1.-smoothstep(.42,.93,abs(up.y));
    float gauge=mix(.32,.68,voidSide);
    // At grazing angles a stream sees the dark, turbulent underside
    // of its own lip. The background horizon must not cut through it.
    vec3 thin=mix(behind*vec3(.62,.85,.85),stream,min(1.,gauge+.43*aeration));
    float flash=smoothstep(.39,.89,.54*strands+.38*veilNoise+.36*atomized);
    lit=mix(lit,thin+waSky.rgb*(.023+.32*flash),falling*.87);
  }
  float white=min(1.,max(aeration,max(field.b*.83,history.z*(.66+.75*smoothstep(.03,.38,field.b)))));
  if(waChart.x>.5&&masked>.5)white=aeration;
  if(waDrift.x>.0||waDrift.z>.5)white=history.z*smoothstep(.35,.91,history.z);
  float foam=0.;
  if(waChart.x>3.2&&masked>.5){
    // Pressed water at a stone glows, the pocket behind it lies in the dark.
    // Air in it greys the green: a faint light, not a coloured gel.
    vec3 glow=waTone.rgb*(1.2+1.1*direct)+waSky.rgb*.12;
    lit=mix(lit,glow,.27*smoothstep(.004,.05,pile)*(1.-fresnel));
    lit*=1.-.3*smoothstep(.004,.03,-pile);
  }
  if(white>.003&&poolFilm>.5){
    // Broken water below a fall: torn, shaded masses over dark channels.
    vec4 boil=waBoil(vec2(p.x,p.y-at.y+waPlume.z),.006*ripple.xy,white,lod);
    float churn=smoothstep(.01,.34,white);
    lit=mix(lit,waTone.rgb*1.05+waSky.rgb*(.015+.07*boil.w),churn*.84);
    foam=waChart.z*smoothstep(.02,.4,white)*boil.x*smoothstep(.0,.026,raw);
    lit=mix(lit,waBoilTint(boil,normal,direct,white),foam);
  }else if(white>.003&&curl<.5){
    // Three drifting samples whose weights keep a constant sum and energy.
    // With two, both are stretched halfway through every change and the
    // thresholds below turn that into a pulse of the whole tongue. Each
    // pass reads a fresh piece of the pattern, or the foam plays a loop.
    vec3 at=vec3(waClock.y)+vec3(.0,.33333333,.66666667);
    vec3 turn=floor(at);
    vec3 age=at-turn;
    vec3 id=3.*(turn-128.*floor(turn/128.))+vec3(.0,1.,2.);
    vec3 share=(vec3(1.)-cos(6.2831853*age))*.33333333;
    float still=exp(-8.*dot(flow,flow));
    vec2 warp=materialPoint+vec2(ripple.x,ripple.y)*.13;
    vec2 first=warp-flow*((age.x-.5)*.81)+(1.-still)*(fract(id.x*vec2(.7548777,.5698403))-vec2(.5));
    vec2 second=warp-flow*((age.y-.5)*.81)+(1.-still)*(fract(id.y*vec2(.7548777,.5698403))-vec2(.5));
    vec2 third=warp-flow*((age.z-.5)*.81)+(1.-still)*(fract(id.z*vec2(.7548777,.5698403))-vec2(.5));
    vec2 gain=inversesqrt(vec2(.5)+.5*still*exp(-length(flow)*vec2(3.4,14.3)));
    // Crossing streaks of the three samples weave a cloth on fast water.
    float soft=.0;
    if(waChart.x>2.5)soft=waChart.x>3.2?.5:1.6;
    float clump=dot(share,vec3(read_waNoise(first*.57,lod).a,read_waNoise(second*.57,lod).a,read_waNoise(third*.57,lod).a));
    float bubbles=dot(share,vec3(read_waNoise(first*2.4,lod+1.+soft).a,read_waNoise(second*2.4,lod+1.+soft).a,read_waNoise(third*2.4,lod+1.+soft).a));
    clump=.493+gain.x*(clump-.493);
    bubbles=.493+gain.y*(bubbles-.493);
    float crest=clamp(.5+.011*ripple.z,.0,1.);
    foam=smoothstep(.56,.94,white*.56+clump*.37+bubbles*.29+crest*.12)*min(1.,white*3.4);
    if(falling>.0)foam=mix(foam,atomized*min(1.,white*2.9),falling);
    if(waVolume.z>.5)foam=max(foam,smoothstep(.35,.91,white*.61+clump*.3+bubbles*.26)*.8);
    foam*=smoothstep(.0,.026,raw)*(.57+.43*bubbles);
    foam=max(foam,smoothstep(.57,1.,aeration)*(.41+.49*bubbles)*(1.-falling));
    foam*=waChart.z;
    vec3 milky=waSky.rgb*(.13+.21*bubbles+.13*falling)+waLight.xyz*(.09+.62*direct);
    if(waChart.x>.5&&waChart.x<1.5){
      milky=mix(milky,waSky.rgb*(.24+.29*veilNoise)+waLight.xyz*(.12+.35*atomized),falling);
      milky*=.66+.23*bubbles+.19*strands;
    }
    lit=mix(lit,milky,foam);
  }
  if(falling>.001&&waPlume.w>.001){
    // Every boil throws foam up the foot of the sheet on its own clock. In
    // between and at the thin ends only a narrow hem hides the contact.
    float climb=at.y-waPlume.z;
    float along=(p.x-waPlume.x)/waSurge.w-.4375;
    vec3 far=(vec3(along)-vec3(${boils.map(b=>b.place.toFixed(2)).join(',')}))/vec3(${boils.map(b=>b.reach.toFixed(2)).join(',')});
    float top=.055+dot(waSurge.xyz,exp(-far*far));
    float up=climb/top;
    if(up<2.){
      float drowned=1.1-.62*up;
      vec4 boil=waBoil(vec2(p.x,p.y-climb),vec2(.0),drowned,lod);
      // It ends in the sheet's own strands, never at a level of its own.
      float reach=up+1.5*(.5-veilNoise)+.8*(.5-boil.w);
      float bury=waChart.z*boil.x*(1.-smoothstep(.7,1.25,reach));
      lit=mix(lit,waBoilTint(boil,vec3(.0,1.,.0),direct,drowned),bury);
      foam=max(foam,bury);
    }
  }
  if(white>.003&&curl>.5){
    float a=fract(waClock.y);
    float b=fract(a+.5);
    // Blend complete sheets at the boundary. Interpolating a metre of
    // parcel drift into a 40 cm strip can invert the material gradient.
    float steep=1.-smoothstep(.26,.9,abs(up.y));
    vec4 film=vec4(.0);
    if(beach<1.){
      float crown=max(arcCover,steep);
      if(crown<1.){
        float turn=floor(waClock.y);
        float later=floor(waClock.y+.5);
        vec2 fresh=3.*fract(turn*vec2(.7548777,.5698403));
        vec2 shift=vec2(.717,1.212)+3.*fract(later*vec2(.5698403,.7548777));
        vec4 oldA=waRollFilm(p-flow*((a-.5)*.81)+fresh,white,width);
        vec4 oldB=waRollFilm(p-flow*((b-.5)*.81)+shift,white,width);
        film=mix(oldA,oldB,abs(2.*a-1.));
      }
      if(crown>.0)film=mix(film,waRollFilm(materialPoint,white,width),crown);
    }
    if(beach>.0){
      // The running edge gathers the bubbles of the film into a broken lace.
      float grit=read_waNoise(p*1.7,lod).a;
      white=max(white,(.18+.5*grit)*beach*waVolume.z*(1.-smoothstep(.002,.008,raw)));
      // Where a bore overruns the film ahead, two patterns meet in one cell.
      // Widen the footprint by that compression, or it draws fine lines.
      vec2 spot=(p-waWashBox.xy)*waWashBox.zw;
      vec2 reach=vec2(.0,.5/waWashState.x);
      vec4 along=(read_waBank(waWashUV(spot+reach)+vec2(.0,.5),.0)-read_waBank(waWashUV(spot-reach)+vec2(.0,.5),.0))*(waWashBox.w*waWashState.x);
      float squeeze=min(24.,max(abs(1.+along.y),abs(1.+along.w)));
      vec4 raft=waRollPair(p+parcels.xy,p+parcels.zw+vec2(.717,1.212),waWashState.y,white,width*mix(1.,squeeze,smoothstep(2.5,9.,squeeze)));
      if(steep>.0){
        vec2 lip=vec2(p.x,.27*p.y-(at.y-waEye.w));
        raft=mix(raft,waRollFilm(lip,white,width),steep);
      }
      film=mix(film,raft,beach);
    }
    foam=clamp(waChart.z*film.x*smoothstep(.0,mix(.013,.004,beach),raw),.0,1.);
    float faceLight=clamp(.39+.61*dot(normal,waSun.xyz),.0,1.);
    vec3 milk=(waSky.rgb*(.25+.16*film.w)+waLight.xyz*(.13+.61*faceLight)*direct)*film.y;
    vec3 emulsion=waTone.rgb*1.14+vec3(.039,.1,.11)*(.46+film.z);
    lit=mix(lit,emulsion,white*.41*waChart.z);
    lit=mix(lit,milk,foam);
  }
  vec3 froth=waShoreFoam(p,field,history,bank,streak,foamPixel,lod,rest.w);
  lit*=1.-.25*hull.w*(1.-fresnel);
  float shelf=froth.x;
  vec3 bubbles=waSky.rgb*(.17+.083*field.a)+waLight.xyz*(.048+.34*direct);
  bubbles*=.64+.26*froth.y+.18*shelf+.17*shore;
  // The broken film shades the bright gravel through the water.
  // Leave the sky reflection and clear gaps between filaments legible.
  if(waDrift.w>.5&&streak.y>.006){
    float shade=streak.y*(.15+.28*field.a)*(1.-fresnel);
    lit*=1.-shade*(1.-.81*shelf);
    bubbles+=waLight.xyz*(.13+.28*direct)*smoothstep(.05,.4,bank.x);
  }
  lit*=1.-.16*froth.z*(1.-shelf);
  lit=mix(lit,bubbles,shelf*(1.-foam));
  foam=max(foam,shelf);
  float waMode=mode;
  if(waMode>17.5){
    // Receiver weights: transmitted (own pixel with the offset withdrawn,
    // screen, survey) and reflected (planar mirror or local trace, local
    // probe, sky). Fresnel splits the pixel between both sides.
    float wSurvey=viaSurvey;
    float wScreen=trust*(1.-wSurvey);
    float wOwn=(1.-trust)*(1.-wSurvey);
    float wLocal=localShare;
    float wProbe=(1.-localShare)*probeShare;
    float wSky=(1.-localShare)*(1.-probeShare);
    float tr=1.-fresnel;
    float covered=smoothstep(-.001,.008,raw);
    vec3 dry=waDry(opaque,mode)*(1.-covered);
    if(waMode==18.)return dry+vec3(wOwn*tr,(wScreen+wSurvey)*tr,fresnel*(.3+.7*(wLocal+wProbe)))*covered;
    if(waMode==19.)return dry+waRamp(path/1.2)*(.25+.75*smoothstep(.0,.02,path))*covered;
    vec3 id=vec3(1.,.0,.0)*wOwn*tr;
    float best=wOwn*tr;
    if(wScreen*tr>best){best=wScreen*tr;id=vec3(.0,1.,.0);}
    if(wSurvey*tr>best){best=wSurvey*tr;id=vec3(.0,.0,1.);}
    if(wLocal*fresnel>best){best=wLocal*fresnel;id=vec3(1.,1.,.0);}
    if(wProbe*fresnel>best){best=wProbe*fresnel;id=vec3(1.,.0,1.);}
    if(wSky*fresnel>best){best=wSky*fresnel;id=vec3(.0,1.,1.);}
    return dry+id*covered;
  }
  if(waMode==13.)return vec3(streak.r,streak.g,streak.r);
  if(waMode==14.)return vec3(field.b,bank.w,.0);
  if(waMode==16.){
    vec2 h=vec2(.032,.0);
    float curl=(waSite(p+h).y-waSite(p-h).y-waSite(p+h.yx).x+waSite(p-h.yx).x)*1.04;
    return vec3(max(.0,curl),abs(curl)*.15,max(.0,-curl));
  }
  if(waMode==17.){
    float lift=(history.x+hullRest+rest.x*waOpt.y)*70.;
    return vec3(max(.0,lift),.55*history.z+.2*length(field.xy),max(.0,-lift))+vec3(.03);
  }
  if(waMode==15.)return vec3(.0);
  if(waMode==12.)return vec3(shelf);
  if(waMode==1.)return vec3(.45+height*12.);
  if(waMode==2.)return vec3(.5)+normal*.5;
  if(waMode==3.)return vec3(.28+.26*flow.x,white,.28+.26*flow.y);
  if(waMode==4.)return reflection;
  if(waMode==5.)return vec3(1.-trust,trust,lightingTrust*.4);
  if(waMode==6.)return vec3(path*.37);
  if(waMode==7.)return vec3(.32+.29*focus);
  if(waMode==8.)return vec3(foam);
  if(waMode==9.)return vec3(fresnel);
  if(waMode==10.)return vec3(silt);
  if(waVolume.z>.5){
    float facing=clamp(dot(up,waSun.xyz),.0,1.);
    float lipShade=smoothstep(.09,.58,at.y-waEye.w)*(1.-foam);
    vec3 scatter=waTone.rgb*(1.19+1.86*facing)+vec3(.007,.032,.038);
    lit=mix(lit,scatter,lipShade*.18);
  }
  float haze=1.-exp(-waAir.w*range);
  vec3 air=waSky.rgb;
  // Far open sea ends in the foot of the sky it stands against.
  if(washed&&waSky.w>.0){
    air=waSkyLight(vec3(view.x,.0,view.z),2.);
    haze=max(haze,.92*smoothstep(35.,120.,range));
  }
  lit=mix(lit,air,haze);
  float rim=1.-smoothstep(.0,.053,max(.0,raw));
  float film=smoothstep(-.001,.008,raw);
  film*=curtainCover;
  float skim=smoothstep(-.003,.003,raw)*(1.-smoothstep(.002,.009+.23*foamPixel,raw));
  // The bright meniscus follows the foam: no drawn outline on a stone.
  skim*=.16+.84*rest.w;
  vec3 blended=mix(opaque,lit*(1.-.205*rim),film);
  if(waBankBounds.z>.0)blended+=waSky.rgb*(.035+.041*field.a)*skim*(1.-shelf);
  return blended;
}
vec3 waShadeView(vec2 uv,float mode){
  vec3 sight=waView(uv);
  float wet=waMedium.y;
  float crossing=0.;
  float pixel=0.;
  float gap=1.;
  if(waPort.x>.0){
    vec3 port=waEye.xyz+sight*waPort.x;
    gap=port.y-waEye.w;
    if(abs(gap)<.19)gap=port.y-waWaterY(port.xz);
    pixel=waPort.x*waClip.w/max(.01,waLens.y);
    wet=1.-smoothstep(-pixel*.87,pixel*.87,gap);
    crossing=waInterfaceDepth(uv);
  }else if(waSection.w>1.5){
    vec2 grid=uv*3.;
    vec4 row=mix(waCut0,waCut1,clamp(grid.y,.0,1.));
    row=mix(row,waCut2,clamp(grid.y-1.,.0,1.));
    row=mix(row,waCut3,clamp(grid.y-2.,.0,1.));
    gap=mix(row.x,row.y,clamp(grid.x,.0,1.));
    gap=mix(gap,row.z,clamp(grid.x-1.,.0,1.));
    gap=mix(gap,row.w,clamp(grid.x-2.,.0,1.));
    if(waSection.w>2.5){
      vec3 port=waEye.xyz+sight*waSection.z;
      vec2 tile=(port.xz-waWashBox.xy)*waWashBox.zw;
      float bed=mix(mix(waCutBed.x,waCutBed.y,uv.x),mix(waCutBed.z,waCutBed.w,uv.x),uv.y);
      float depth=read_waBank(waWashUV(tile),.0).r;
      float weight=smoothstep(.0,.095,min(tile.x,1.-tile.x))*smoothstep(.0,.14,tile.y)*(1.-smoothstep(.92,1.,tile.y));
      float shallow=port.y-waMedium.x-depth;
      gap=max(bed-port.y,waSection.w>3.5?shallow:mix(gap,shallow,weight));
    }
    pixel=waSection.z*waClip.w/max(.01,waLens.y);
    wet=1.-smoothstep(-pixel,pixel,gap);
  }else if(waSection.z>.0){
    gap=waEye.y-waMedium.x+waSection.z*(sight.y-dot(sight.xz,waSection.xy));
    pixel=waSection.z*waClip.w/max(.01,waLens.y);
    wet=1.-smoothstep(-pixel*.87,pixel*.87,gap);
  }
  // surfaceVariant() turns these into one side of the water line.
  if(wet<-7.){discard;return vec3(.0);}
  float side=wet;
  if(mode==11.)return vec3(.025+.02*wet,.07+.72*wet,.13+.75*wet);
  vec2 lensUV=uv;
  if(waPort.x>.0&&abs(gap)<.00128){
    // Refraction at the film on a flat camera window bends the view
    // outwards on either side. Use the actual roll of the lens.
    vec2 vertical=vec2(waFrame[0].y,waFrame[1].y)/waLens.xy;
    float bend=gap*.48*(1.-smoothstep(.0,.00128,abs(gap)));
    lensUV=clamp(uv+vertical*(bend/(waPort.x*max(.36,dot(vertical,vertical)))),vec2(.0),vec2(1.));
    crossing=waInterfaceDepth(lensUV);
  }
  vec3 colour=waComposite(lensUV,side,crossing,mode);
  if(waMistBox.w>.001&&wet<.5&&mode==.0&&waChart.z>.0)
    colour=waMistLight(colour,waEye.xyz,sight,lensUV);
  // Narrow refracting lip at the glass. Its support is in sensor metres,
  // not a screen-wide colour grade or a fixed horizontal split.
  float lip=max(pixel*1.26,waSection.w>1.5?.00009:.00053);
  float dark=1.-smoothstep(.0,lip*1.48,abs(gap));
  float bright=1.-smoothstep(.0,lip*.61,abs(gap-lip*.81));
  return colour*(1.-dark*.43)+waSky.rgb*(.062*bright);
}
// Diagnostic inset: a minified copy of the whole frame in another mode.
// slot counts from the right edge; returns local UV, rim and coverage.
vec4 waPanel(vec2 uv,float slot,float kind){
  if(kind<.0)return vec4(.0);
  float s=waInspect.w;
  vec2 margin=waClip.zw*8.;
  vec2 corner=vec2(1.-(slot+1.)*(s+margin.x),margin.y);
  vec2 local=(uv-corner)/s;
  if(local.x<.0||local.y<.0||local.x>1.||local.y>1.)return vec4(.0);
  vec2 edge=min(local,vec2(1.)-local)*s/waClip.zw;
  return vec4(local,1.-smoothstep(1.,2.,min(edge.x,edge.y)),1.);
}
vec3 waShade(vec2 uv){
  float mode=waOptions.y;
  vec2 q=uv;
  float rim=.0;
  if(waInspect.w>.0){
    vec4 a=waPanel(uv,.0,waInspect.x);
    vec4 b=waPanel(uv,1.,waInspect.y);
    vec4 c=waPanel(uv,2.,waInspect.z);
    if(a.w>.0){q=a.xy;mode=waInspect.x;rim=a.z;}
    if(b.w>.0){q=b.xy;mode=waInspect.y;rim=b.z;}
    if(c.w>.0){q=c.xy;mode=waInspect.z;rim=c.z;}
  }
  return mix(waShadeView(q,mode),vec3(.9),rim);
}
`

export const vertexShader='varying vec2 waCoord; void main(){waCoord=uv;gl_Position=vec4(position.xy,0.,1.);}'
export const cameraFragment=(medium=null,off=[])=>[
  'varying vec2 waCoord;',
  ...Object.entries(inputs).map(([name,type])=>'uniform '+type+' '+name+';'),
  ...Object.entries(images).map(([name,kind])=>'uniform highp sampler2D'+(kind==='array'?'Array':'')+' '+name+';'),
  ...Object.entries(images).map(([name,kind])=>read(name,kind)),
  surfaceVariant(waterBody,medium,off),
  'void main(){gl_FragColor=vec4(waShade(waCoord),1.);',
  '#include <tonemapping_fragment>',
  '#include <colorspace_fragment>',
  '}'
].join('\n')
export const fragmentShader=cameraFragment()
