// Piecewise water volume carrying impact air. A station is an ellipsoid
// with compact support. Its extinction profile is (1 - radius²)². Integrate
// analytically between the eye, first bed and first exit, in world metres.
export const airCount=8
export const airInputs=Object.fromEntries(['waPlume','waPlumeBox','waMistBox','waSurge',...Array.from({length:airCount},(_,i)=>['waJet'+i,'waMist'+i]).flat()].map(k=>[k,'vec4']))

export function createEntrainment(centre,width,level,station,boils=null){
  const pitch=width/airCount,left=centre-width*.5+pitch*.5
  const cells=new Float32Array(airCount*4),work={}
  const span=[left,pitch,0,0],bounds=[0,0,0,0]
  const mist=new Float32Array(airCount*4),mistBounds=[0,0,0,0]
  // How far up its sheet each of three boils throws foam, metres.
  const surge=[0,0,0,0]
  let last
  function update(t){
    if(last===t)return
    let min=Infinity,max=-Infinity,bottom=0,strength=0
    span[2]=level(t)
    let lo=Infinity,hi=-Infinity,top=0,peak=0
    for(let i=0;i<airCount;i++){
      const x=left+i*pitch,k=i*4
      work.mist=0
      station(t,x,work)
      const depth=Math.max(.012,work.depth),radius=Math.max(.018,work.radius)
      const air=Math.max(0,work.density)
      cells[k]=work.z;cells[k+1]=radius;cells[k+2]=depth;cells[k+3]=air
      min=Math.min(min,work.z-radius);max=Math.max(max,work.z+radius)
      bottom=Math.max(bottom,depth);strength=Math.max(strength,air)
      const h=Math.max(.012,work.lift??0),r=Math.max(.018,work.spread??0),z=work.front??work.z
      mist[k]=z;mist[k+1]=r;mist[k+2]=h;mist[k+3]=Math.max(0,work.mist)
      lo=Math.min(lo,z-r);hi=Math.max(hi,z+r)
      top=Math.max(top,h);peak=Math.max(peak,mist[k+3])
    }
    bounds[0]=min;bounds[1]=max;bounds[2]=span[2]-bottom*1.21;bounds[3]=pitch*1.73
    mistBounds[0]=lo;mistBounds[1]=hi;mistBounds[2]=span[2]+1.1*top;mistBounds[3]=peak
    span[3]=strength
    boils?.(t,surge)
    last=t
  }
  function densityAt(x,y,z,t){
    update(t)
    if(y>span[2]||y<bounds[2]||z<bounds[0]||z>bounds[1])return 0
    let extinction=0
    for(let i=0;i<airCount;i++){
      const k=4*i,u=(x-left-i*pitch)/bounds[3],v=(y-span[2])/cells[k+2]+.21,w=(z-cells[k])/cells[k+1]
      const d=Math.max(0,1-u*u-v*v-w*w)
      extinction+=d*d*cells[k+3]
    }
    return extinction
  }
  return {update,refresh(){last=undefined},densityAt,cells,span,bounds,mist,mistBounds,surge}
}

export const plumeShader=/*glsl*/`
float waAirIntegral(float u){
  float s=u*u;
  return u*(1.+s*(-.6666667+.2*s));
}
vec2 waAirJet(vec3 eye,vec3 ray,float path,float station,vec4 jet,float above){
  if(jet.w<.0001)return vec2(.0);
  vec3 size=vec3(waPlumeBox.w*mix(1.,1.24,above),jet.z,jet.y);
  vec3 centre=vec3(waPlume.x+station*waPlume.y,waPlume.z+mix(-.21,.1,above)*jet.z,jet.x);
  vec3 a=(eye-centre)/size;
  vec3 d=ray/size;
  float dd=dot(d,d);
  float nearT=-dot(a,d)/dd;
  vec3 foot=a+d*nearT;
  float peak=1.-dot(foot,foot);
  if(peak<=.0)return vec2(.0);
  float radius=sqrt(peak/dd);
  float lo=max(.0,nearT-radius);
  float hi=min(path,nearT+radius);
  if(hi<=lo)return vec2(.0);
  float integral=waAirIntegral((hi-nearT)/radius)-waAirIntegral((lo-nearT)/radius);
  float weight=jet.w*peak*peak*radius*integral;
  return vec2(weight,weight*clamp(nearT,lo,hi));
}
// Airborne droplets occupy a different volume from the bubbles below
// the impact. Clip to the first opaque or water surface along this ray.
// Sum the smooth volumes first, then bend their sum with one slow, blurred
// pattern. Fine noise per station reads as a printed cloud on dark walls.
vec3 waMistLight(vec3 rgb,vec3 eye,vec3 sight,vec2 uv){
  vec3 ray=normalize(sight);
  float d=read_waSheetDepth(uv);
  if(waOpt.w>.5)d=1.-d;
  float path=min(waDistance(uv),waClip.x/((1.-d)+d*(waClip.x/waClip.y)));
  float reach=min(23.,length(sight)*path);
  vec3 end=eye+reach*ray;
  if(min(eye.z,end.z)>waMistBox.y||max(eye.z,end.z)<waMistBox.x||
      min(eye.y,end.y)>waMistBox.z||max(eye.y,end.y)<waPlume.z)return rgb;
  if(ray.y<-.00001)reach=min(reach,(waPlume.z-eye.y)/ray.y);
  vec2 air=vec2(.0);
  for(int j=0;j<int(waInside.z);j++){
    vec4 jet=waMist0;
    ${Array.from({length:airCount-1},(_,i)=>'if(j=='+(i+1)+')jet=waMist'+(i+1)+';').join('\n    ')}
    // Two unequal wisps leave a fall past its ends, one twice as far.
    float at=float(j);
    if(waChart.x<1.5){
      if(j==0)at-=1.9;
      if(j==${airCount-1})at+=.95;
    }
    air+=waAirJet(eye,ray,reach,at,jet,1.);
  }
  float mass=air.x*waChart.z;
  if(mass<.0004)return rgb;
  float t=air.y/air.x;
  vec3 p=eye+ray*t;
  // Wisps slide outwards from the middle of the fall and lean, so the two
  // sides never mirror each other. They are long along their own path.
  vec2 away=vec2(p.x-waPlume.x-3.5*waPlume.y,p.z-.5*(waMistBox.x+waMistBox.y));
  float outward=sqrt(dot(away,away)+.3);
  float rise=p.y-waPlume.z;
  float clock=waChart.y;
  float lod=max(3.1,log2(max(.001,t*waClip.w*256./waLens.y)));
  float broad=read_waNoise(vec2(.31*outward-.052*clock,.47*rise+.19*away.x-.11*away.y-.021*clock),lod).a;
  float wisp=read_waNoise(vec2(.52*outward-.13*clock,1.25*rise-.34*away.x+.23*away.y+.16*broad-.047*clock),lod).a;
  // Thin out upwards long before the volume ends, higher under some wisps.
  float tall=rise/max(.01,waMistBox.z-waPlume.z);
  // A lens inside the cloud must not fog over.
  mass*=(1.-smoothstep(.04,.6+.7*broad,tall))*smoothstep(.2,1.9,t);
  // The core stays closed. Only the thin margin opens into single wisps.
  float core=1.-exp(-1.6*mass);
  float open=smoothstep(.34,.76,.45*broad+.55*wisp);
  float opacity=.47*(1.-exp(-mass*mix(.12+1.7*open,.72+.5*open,core)));
  float back=pow(max(.0,dot(ray,waSun.xyz)),4.);
  vec3 light=waSky.rgb*.47+waLight.rgb*(.16+.4*back)*min(1.2,waSun.w);
  return mix(rgb,mix(light,waTone.rgb*1.2+waSky.rgb*.36,.42),opacity);
}
vec3 waAerated(vec3 rgb,vec3 eye,vec3 ray,float path,float pixel){
  if(waPlume.w<.001||path<.001||waVolume.w<=.0)return rgb;
  float reach=min(14.,path);
  vec3 end=eye+ray*reach;
  if(min(eye.z,end.z)>waPlumeBox.y||max(eye.z,end.z)<waPlumeBox.x||
      max(eye.y,end.y)<waPlumeBox.z||min(eye.y,end.y)>waPlume.z)return rgb;
  // Free air above the basin contributes no bubble extinction.
  vec3 beginAt=eye;
  float skip=.0;
  if(eye.y>waPlume.z){
    if(ray.y>=-.00001)return rgb;
    skip=(waPlume.z-eye.y)/ray.y;
    beginAt=eye+skip*ray;
    reach-=skip;
  }else if(ray.y>.00001)reach=min(reach,(waPlume.z-eye.y)/ray.y);
  if(reach<=.0)return rgb;
  vec2 air=vec2(.0);
  for(int j=0;j<int(waInside.z);j++){
    vec4 jet=waJet0;
    ${Array.from({length:airCount-1},(_,i)=>'if(j=='+(i+1)+')jet=waJet'+(i+1)+';').join('\n    ')}
    air+=waAirJet(beginAt,ray,reach,float(j),jet,.0);
  }
  if(air.x<=.0001)return rgb;
  float t=air.y/air.x+skip;
  vec3 p=eye+ray*t;
  float lod=max(.0,log2(max(.001,t*pixel*123.)));
  vec2 q=vec2(p.x+.66*p.z,p.y-.32*p.z);
  float warp=read_waNoise(q*.47-vec2(.04,.11)*waClock.x,lod).a;
  vec2 chart=q+vec2(.27,.18)*(warp-.5);
  float core=read_waNoise(chart*1.13+vec2(-.02,.36)*waClock.x,lod+.41).a;
  float g=read_waNoise(chart*4.8-vec2(.0,.68)*waClock.x,lod+1.15).a;
  // Single bright bubbles suit the thin surf. In the dense boil under a fall
  // they only flicker.
  float flecks=.5;
  float pale=.55;
  if(waChart.x>1.5){
    pale=1.;
    flecks=read_waNoise(chart*17.4-vec2(.1,2.4)*waClock.x,lod+1.62).a;
  }
  float opacity=1.-exp(-air.x*max(.1,.53+1.91*(core-.5)+.74*g+.41*(flecks-.5))*waVolume.w);
  float depth=max(.0,waPlume.z-p.y);
  vec3 illumination=waSky.rgb*(.24+.29*waSun.w)*exp(-depth*1.44);
  vec3 glow=mix(waTone.rgb,illumination,(.74+.25*g)*pale)+waSky.rgb*.42*smoothstep(.64,.84,flecks);
  vec3 loss=exp(-waExtinction()*t);
  return mix(rgb,glow*loss+waTone.rgb*(vec3(1.)-loss)*.81,opacity);
}
`
