import { lagoonInputs, stoneSlots } from './inputs.js'

// WebGL 2 path of the lagoon passes. src/lagoon/shader-wgsl.js is the
// line-by-line WGSL counterpart for WebGPU; keep both in step.
const header = samplers => [
  ...lagoonInputs.map(k => 'uniform vec4 ' + k + ';'),
  'uniform vec4 lgStones[' + stoneSlots + '];',
  ...samplers.map(k => 'uniform highp sampler2D ' + k + ';')
].join('\n')

// Shared by the ground and composite passes.
const library = /* glsl */`
#define LG_PI 3.14159265
#define LG_IOR 1.333
float lgHash(vec2 p){
  vec3 q=fract(vec3(p.x,p.y,p.x)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float lgNoise(vec2 p){
  vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
  float a=lgHash(i),b=lgHash(i+vec2(1.,0.)),c=lgHash(i+vec2(0.,1.)),d=lgHash(i+vec2(1.,1.));
  return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
}
vec3 lgNoiseD(vec2 p){
  vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),du=6.*f*(1.-f);
  float a=lgHash(i),b=lgHash(i+vec2(1.,0.)),c=lgHash(i+vec2(0.,1.)),d=lgHash(i+vec2(1.,1.));
  float k1=b-a,k2=c-a,k4=a-b-c+d;
  return vec3(a+k1*u.x+k2*u.y+k4*u.x*u.y,du*vec2(k1+k4*u.y,k2+k4*u.x));
}
float lgFresnel(float ci,float eta){
  float st=eta*eta*(1.-ci*ci);
  if(st>=1.)return 1.;
  float ct=sqrt(1.-st);
  float rs=(eta*ci-ct)/(eta*ci+ct),rp=(ci-eta*ct)/(ci+eta*ct);
  return .5*(rs*rs+rp*rp);
}
// Warm grey sand: broad patches, grain and dark specks. Below the pixel
// footprint the specks are replaced by their mean, never by noise.
vec3 lgSandColour(vec3 p,float fp){
  float broad=.6*lgNoise(p.xz*.31+3.7)+.4*lgNoise(p.xz*1.7);
  vec3 c=mix(vec3(.39,.273,.163),vec3(.73,.508,.317),broad);
  float fine=1.-smoothstep(.001,.009,fp);
  float grain=lgNoise(p.xz*95.)-.5;
  float speck=smoothstep(.72,.93,lgNoise(p.xz*172.));
  c*=1.+grain*.29*fine;
  c*=1.-.235*mix(.04,speck,fine);
  return c;
}
// Small wind-sorted ripples in patches and grain relief, as a slope.
vec2 lgSandSlope(vec2 xz,float fp){
  float turn=1.7*lgNoise(xz*.17+9.1);
  vec2 dir=vec2(cos(turn),sin(turn));
  vec3 w=lgNoiseD(xz*1.9);
  float ph=48.*dot(xz,dir)+3.*w.x;
  float zone=smoothstep(.35,.75,lgNoise(xz*.45+1.3));
  float amp=.0036*zone*(1.-smoothstep(.01,.035,fp));
  vec2 g=amp*cos(ph)*(48.*dir+5.7*w.yz);
  vec3 n1=lgNoiseD(xz*31.);
  g+=n1.yz*.017*(1.-smoothstep(.004,.014,fp));
  return g;
}
vec3 lgStoneColour(vec3 p,float fp){
  vec2 q=p.xz+p.y*vec2(.71,-.37);
  float n=.55*lgNoise(q*7.)+.45*lgNoise(q*19.+5.);
  vec3 c=mix(vec3(.256,.228,.201),vec3(.591,.525,.455),n);
  float fine=1.-smoothstep(.0015,.008,fp);
  float dark=smoothstep(.69,.935,lgNoise(q*156.+p.y*vec2(-83.5,108.3)));
  c*=1.-.37*mix(.035,dark,fine);
  return c;
}
vec3 lgLandColour(vec3 p){
  float n=.5*lgNoise(p.xz*.05)+.3*lgNoise(p.xz*.21)+.2*lgNoise(p.xz*.9);
  return mix(vec3(.335,.325,.305),vec3(.425,.425,.415),n);
}
// Caustic layers are depth samples of one photon mesh; blend between them,
// fade from flat water at the surface and blur out below the last layer.
float lgLayerMix(vec3 c,float d){
  if(d<lgLayers.x)return mix(1.,c.r,smoothstep(0.,lgLayers.x,d));
  if(d<lgLayers.y)return mix(c.r,c.g,(d-lgLayers.x)/(lgLayers.y-lgLayers.x));
  if(d<lgLayers.z)return mix(c.g,c.b,(d-lgLayers.y)/(lgLayers.z-lgLayers.y));
  return mix(c.b,1.,smoothstep(lgLayers.z,lgLayers.z*2.6,d));
}
// Irradiance of the refracted sun relative to flat water at a receiver
// depth. The entry point of the sun ray on the mean surface indexes the
// ripple map; the long swell tilts it (sway) and focuses it (Jacobian).
float lgFocus(vec3 p,float depth,vec2 gx,vec2 gy){
  vec2 entry=p.xz+lgSunW.xz/lgSunW.y*depth;
  float texel=2.*lgTiles.w,metre=lgTiles.y*texel;
  vec2 su=entry/lgTiles.y+lgTiles.w;
  vec3 s0=textureLod(lgSwell,su,0.).xyz;
  vec3 s1=textureLod(lgSwell,su+vec2(texel,0.),0.).xyz;
  vec3 s2=textureLod(lgSwell,su+vec2(0.,texel),0.).xyz;
  vec4 m=lgSwellM;
  vec2 shift=vec2(m.x*s0.y+m.y*s0.z,m.z*s0.y+m.w*s0.z);
  vec2 ex=(s1.yz-s0.yz)/metre,ez=(s2.yz-s0.yz)/metre;
  float a=1.+depth*(m.x*ex.x+m.y*ex.y),b=depth*(m.x*ez.x+m.y*ez.y);
  float c=depth*(m.z*ex.x+m.w*ex.y),d=1.+depth*(m.z*ez.x+m.w*ez.y);
  float swell=clamp(1./max(a*d-b*c,.3),.55,1.8);
  vec2 u=(entry-depth*shift)/lgTiles.x;
  // Finite solar disc and receiver footprint. At depth even a
  // magnified receiver sees a blur, not a single projected ray.
  float footprint=max(depth*.0079/lgTiles.x,max(length(gx),length(gy)));
  float level=log2(max(1.,footprint*float(textureSize(lgCaustic,0).x)));
  vec3 layers=textureLod(lgCaustic,u,level).rgb;
  vec3 average=textureLod(lgCaustic,vec2(.5),16.).rgb;
  return lgLayerMix(layers/max(average,vec3(.01)),depth)*swell;
}
float lgSphereShadow(vec3 ro,vec3 rd,vec4 s){
  if(s.w<=0.)return 1.;
  vec3 oc=ro-s.xyz;
  float b=dot(oc,rd),c=dot(oc,oc)-s.w*s.w,h=b*b-c;
  float d=sqrt(max(0.,s.w*s.w-h))-s.w;
  float t=-b-sqrt(max(h,0.));
  if(b>=0.)return 1.;
  return smoothstep(0.,1.,4.*d/max(t,1e-4));
}
float lgSphereOcclusion(vec3 p,vec3 n,vec4 s){
  if(s.w<=0.)return 1.;
  vec3 r=s.xyz-p;
  float l=length(r);
  if(l<s.w*1.05)return 1.;
  return 1.-.8*max(dot(n,r/l),0.)*s.w*s.w/(l*l);
}
float lgShadow(vec3 p,vec3 l){
  float s=1.;
  for(int i=0;i<${stoneSlots};i++)s*=lgSphereShadow(p,l,lgStones[i]);
  return s;
}
// Irradiance/pi under water at depth: refracted beam (focused, shadowed),
// attenuated sky light from the dome and light returned by the sand.
vec3 lgUnder(vec3 n,float depth,float focus,float shade,float ao){
  vec3 beam=lgSunColor.rgb*(lgSun.w*lgSunW.w)*exp(-lgDown.rgb*depth/lgSunW.y);
  vec3 sky=lgSkyE.rgb*.92*exp(-lgDown.rgb*depth);
  float dome=.58+.42*n.y,bounce=lgSkyE.w*(.5-.5*n.y);
  // Filmic shoulder on the resolved beam, retaining the underlying
  // radiometric measurement for probes. Suppress isolated fold flashes.
  float film=.504+.27*min(1.22,focus)+1.52*(1.-exp(-.65*max(0.,focus-1.16)));
  return (beam*max(dot(n,lgSunW.xyz),0.)*film*shade+(sky*dome+(sky+beam*lgSunW.y)*bounce)*ao)/LG_PI;
}
vec3 lgAirLit(vec3 n,float shade,float ao){
  return (lgSunColor.rgb*lgSun.w*max(dot(n,lgSun.xyz),0.)*shade+lgSkyE.rgb*(.58+.42*n.y)*ao)/LG_PI;
}
`

const ground = /* glsl */`
vec4 lgGround(vec3 p,vec3 geo,vec3 tint,vec3 dpx,vec3 dpy){
  vec3 n=normalize(geo);
  float fp=max(length(dpx),length(dpy));
  float depth=lgLevel.x-p.y;
  bool leaf=lgKind.x>1.5,stone=lgKind.x>.5&&!leaf;
  vec3 albedo;
  if(leaf){
    // Double-sided tissue transmits part of the backlight. Diffuse
    // wrap softens thin edges without a transparent pass or sorting.
    n=normalize(n*sign(dot(n,lgSunW.xyz))+.29*lgSunW.xyz);
    albedo=tint;
  }else if(stone){
    albedo=lgStoneColour(p,fp);
    vec3 b=lgNoiseD(p.xz*23.+p.y*11.);
    n=normalize(n+vec3(b.y,0.,b.z)*.05*(1.-smoothstep(.003,.012,fp)));
  }else{
    albedo=lgSandColour(p,fp)*tint;
    vec2 g=lgSandSlope(p.xz,fp)*clamp(n.y*2.-1.,0.,1.);
    n=normalize(n-vec3(g.x,0.,g.y));
    float above=p.y-lgLevel.x;
    albedo*=1.-.28*smoothstep(-.03,.03,above)*(1.-smoothstep(.12,.7,above));
    albedo=mix(albedo,lgLandColour(p),smoothstep(.8,3.5,above));
  }
  vec3 l=depth>0.?lgSunW.xyz:lgSun.xyz;
  float shade=stone?1.:lgShadow(p,l),ao=1.;
  if(!stone&&!leaf)for(int i=0;i<${stoneSlots};i++)ao*=lgSphereOcclusion(p,n,lgStones[i]);
  vec3 radiance;
  if(depth>0.){
    float focus=lgFocus(p,depth,dpx.xz/lgTiles.x,dpy.xz/lgTiles.x);
    radiance=albedo*lgUnder(n,depth,focus,shade,ao);
    if(leaf){
      // A waxy edge catches the light on both sides of a ribbon.
      vec3 v=normalize(lgEye.xyz-p);
      float rim=1.-abs(dot(normalize(geo),v));
      float sheen=rim*rim*(.17+.13*min(1.7,focus));
      float lobe=clamp(dot(n,normalize(v+lgSunW.xyz)),0.,1.);
      lobe*=lobe;lobe*=lobe;lobe*=lobe;
      float gleam=(sheen+.31*lobe*lobe)*shade;
      radiance=radiance*vec3(1.23,1.04,1.12)+sqrt(max(albedo,vec3(0.)))*vec3(.39,.55,.57)*gleam;
    }
  }else radiance=albedo*lgAirLit(n,shade,ao);
  // Distance code: 1/(1+d/8). Averaging under MSAA stays monotone.
  return vec4(radiance,1./(1.+length(p-lgEye.xyz)*.125));
}
`

const composite = /* glsl */`
vec3 lgRay(vec2 uv){return normalize(lgFwd.xyz+(2.*uv.x-1.)*lgRight.xyz+(2.*uv.y-1.)*lgUp.xyz);}
vec3 lgProject(vec3 p){
  vec3 r=p-lgEye.xyz;
  float z=dot(r,lgFwd.xyz);
  vec2 ndc=vec2(dot(r,lgRight.xyz)/(lgRight.w*lgRight.w),dot(r,lgUp.xyz)/(lgUp.w*lgUp.w))/max(z,1e-4);
  return vec3(.5+.5*ndc,z);
}
vec4 lgOpaqueAt(vec2 uv){return textureLod(lgOpaque,uv,0.);}
float lgDistance(float a){return a>1e-5?8.*(1./a-1.):1e5;}
vec3 lgWaves(vec2 xz,float detail){
  vec3 a=textureLod(lgSwell,xz/lgTiles.y+lgTiles.w,0.).xyz;
  vec3 b=textureLod(lgRipple,xz/lgTiles.x+lgTiles.z,0.).xyz;
  return a+b*detail;
}
float lgDetail(float t,float pxa){return 1.-smoothstep(.012,.06,t*pxa);}
float lgSide(vec3 o,vec3 d,float t,float side,float pxa){
  return side*(o.y+d.y*t-lgLevel.x-lgWaves(o.xz+d.xz*t,lgDetail(t,pxa)).x);
}
// First crossing of the moving surface after t0 inside the wave slab.
float lgSurface(vec3 o,vec3 d,float t0,float t1,float side,float pxa){
  float dy=abs(d.y)<1e-5?1e-5:d.y;
  float ta=(lgLevel.x+lgLevel.z-o.y)/dy,tb=(lgLevel.x-lgLevel.z-o.y)/dy;
  float lo=max(t0,min(ta,tb)),hi=min(t1,max(ta,tb));
  if(lo>=hi)return -1.;
  float pt=lo,pf=lgSide(o,d,lo,side,pxa);
  if(pf>=0.)return lo;
  for(int i=1;i<=24;i++){
    float s=float(i)/24.,t=lo+(hi-lo)*s*s;
    float f=lgSide(o,d,t,side,pxa);
    if(f>=0.){
      float a=pt,b=t,fa=pf,fb=f;
      for(int k=0;k<5;k++){
        float m=a+(b-a)*clamp(fa/(fa-fb),.15,.85);
        float fm=lgSide(o,d,m,side,pxa);
        if(fm>=0.){b=m;fb=fm;}else{a=m;fa=fm;}
      }
      return a+(b-a)*fa/(fa-fb);
    }
    pt=t;pf=f;
  }
  return -1.;
}
float lgBedHeight(vec2 xz){
  vec2 u=(xz-lgBedBox.xy)*lgBedBox.zw;
  float inside=step(0.,u.x)*step(0.,u.y)*step(u.x,1.)*step(u.y,1.);
  return mix(lgBedInfo.x,textureLod(lgBedMap,clamp(u,0.,1.),0.).x,inside);
}
float lgTraceBed(vec3 o,vec3 d,float tmax){
  float pt=0.;
  for(int i=1;i<=16;i++){
    float s=float(i)/16.,t=tmax*s*s;
    vec3 p=o+d*t;
    if(p.y<lgBedHeight(p.xz)){
      float a=pt,b=t;
      for(int k=0;k<6;k++){
        float m=.5*(a+b);
        vec3 q=o+d*m;
        if(q.y<lgBedHeight(q.xz))b=m;else a=m;
      }
      return .5*(a+b);
    }
    pt=t;
  }
  return -1.;
}
vec3 lgSolid(vec2 xz){
  vec2 u=(xz-lgSolidBox.xy)*lgSolidBox.zw;
  if(lgSolidBox.z<=0.||min(min(u.x,u.y),min(1.-u.x,1.-u.y))<0.)return vec3(-65504.,0.,0.);
  return textureLod(lgBedMap,u,0.).gba;
}
// Restrict the fine survey to intervals near actual objects. The ray
// returns the first intersection even when the object is off screen.
float lgReceiver(vec3 o,vec3 d,float floorT,float limit){
  if(lgSolidBox.z<=0.)return floorT;
  float best=floorT>0.?floorT:limit;
  for(int i=0;i<${stoneSlots};i++){
    vec4 sphere=lgStones[i];
    vec3 dp=sphere.xyz-o;
    float mid=dot(d,dp),r=1.72*sphere.w;
    float disc=r*r-dot(dp,dp)+mid*mid;
    if(disc<=0.||mid+r<=0.||mid-r>=best)continue;
    float extent=sqrt(disc);
    float start=max(0.,mid-extent),end=min(best,mid+extent);
    float a=start;
    for(int j=1;j<=10;j++){
      float t=mix(start,end,float(j)*.1);
      vec3 p=o+d*t;
      if(p.y<lgSolid(p.xz).x){
        float b=t;
        for(int k=0;k<6;k++){
          float m=.5*(a+b);
          vec3 q=o+d*m;
          if(q.y<lgSolid(q.xz).x)b=m;else a=m;
        }
        best=b;
        break;
      }
      a=t;
    }
  }
  return best<limit?best:floorT;
}
vec3 lgBedNormal(vec2 xz){
  float e=lgBedInfo.y;
  float hx=lgBedHeight(xz+vec2(e,0.))-lgBedHeight(xz-vec2(e,0.));
  float hz=lgBedHeight(xz+vec2(0.,e))-lgBedHeight(xz-vec2(0.,e));
  return normalize(vec3(-hx,2.*e,-hz));
}
// The bed where the opaque pass never saw it: same albedo, light and focus.
vec3 lgBedLight(vec3 b,float fp){
  vec3 solid=lgSolid(b.xz);
  bool objectHit=abs(solid.x-b.y)<.012;
  vec3 n=objectHit?normalize(vec3(solid.y,sqrt(max(.002,1.-dot(solid.yz,solid.yz))),solid.z)):lgBedNormal(b.xz);
  float depth=lgLevel.x-b.y;
  vec3 albedo=objectHit?lgStoneColour(b,fp):lgSandColour(b,fp);
  if(!objectHit&&lgBedInfo.z>0.){
    vec2 uv=(b.xz-lgCoverBox.xy)*lgCoverBox.zw;
    if(min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))>0.){
      vec4 c=textureLod(lgCover,uv,0.);
      albedo=albedo*(1.-c.a)+c.rgb;
    }
  }
  float shade=objectHit?1.:lgShadow(b,depth>0.?lgSunW.xyz:lgSun.xyz);
  vec3 radiance=vec3(0.);
  if(depth<=0.)radiance=mix(albedo,lgLandColour(b),smoothstep(.8,3.5,-depth))*lgAirLit(n,shade,1.);
  else{
    float g=max(fp,.002)/lgTiles.x;
    radiance=albedo*lgUnder(n,depth,lgFocus(b,depth,vec2(g,0.),vec2(0.,g)),shade,1.);
  }
  return radiance;
}
// Radiance leaving a bed point. Reuse the opaque pass where it saw that
// very point (screen position and distance agree), else shade it here.
vec3 lgBedRadiance(vec3 b,float fp){
  vec3 s=lgProject(b);
  float edge=smoothstep(0.,lgBedInfo.z>0.?.135:.02,min(min(s.x,s.y),min(1.-s.x,1.-s.y)));
  float trust=0.;
  vec3 seen=vec3(0.);
  if(s.z>lgEye.w&&edge>0.){
    vec4 o=lgOpaqueAt(s.xy);
    float want=length(b-lgEye.xyz);
    trust=edge*(1.-smoothstep(.005,.021,abs(lgDistance(o.a)-want)/(want+.3)));
    // A refracted ray can meet the crown before the surveyed sand.
    // Accept that nearer opaque hit only inside the submerged canopy.
    if(lgBedInfo.z>0. && b.y<lgLevel.x){
      float gap=want-lgDistance(o.a);
      float lift=gap*max(.22,abs(b.y-lgEye.y)/max(want,.001));
      float keep=1.-smoothstep(lgBedInfo.z*.83,lgBedInfo.z,lift);
      if(gap>0.)trust=max(trust,edge*keep);
    }
    seen=o.rgb;
  }
  if(trust>.995)return seen;
  return mix(lgBedLight(b,fp),seen,trust);
}
vec3 lgSky(vec3 r){
  float y=max(r.y,1e-5);
  vec3 c=mix(lgHorizon.rgb,lgZenith.rgb,pow(y,.6));
  float mu=max(dot(r,lgSun.xyz),0.);
  c+=lgSunColor.rgb*(.05*pow(mu,5.)+.22*pow(mu,48.));
  float az=atan(r.x,r.z);
  float top=lgHorizon.w+dot(lgLandA,sin(vec4(2.,3.,5.,7.)*az+lgLandP));
  float hill=(1.-smoothstep(top-.004,top+.004,r.y))*step(-.08,r.y);
  return mix(c,mix(vec3(.30,.297,.287),lgHorizon.rgb*.92,.42),hill);
}
vec3 lgGlint(vec3 r,float rough){
  float a=rough*rough;
  float lobe=exp(-(1.-dot(r,lgSun.xyz))/a)/(2.*LG_PI*a);
  return lgSunColor.rgb*lgSun.w*min(lobe,24.);
}
vec3 lgSeg(vec3 x,float len){vec3 s=max(x,vec3(1e-3));return (1.-exp(-s*len))/s;}
// Sight line through water from a: attenuated colour plus the light
// scattered into it (sun beam once, diffuse field with reduced extinction).
vec3 lgWater(vec3 colour,vec3 a,vec3 d,float len){
  vec3 ab=lgAbsorb.rgb;
  float b=lgAbsorb.w,g=lgDown.w,mu=lgSunW.y;
  vec3 c=ab+b;
  float z=max(lgLevel.x-a.y,0.);
  vec3 kb=lgDown.rgb/mu;
  vec3 beam=lgSunColor.rgb*(lgSun.w*lgSunW.w)*exp(-kb*z);
  vec3 sky=lgSkyE.rgb*.92*exp(-lgDown.rgb*z);
  float cs=dot(d,lgSunW.xyz);
  float hg=(1.-g*g)/(4.*LG_PI*pow(max(1.+g*g-2.*g*cs,1e-4),1.5));
  vec3 single=beam*mix(1./(4.*LG_PI),hg,.55)*lgSeg(c-kb*d.y,len);
  vec3 multi=(sky+beam*mu)*(.5/LG_PI)*lgSeg(ab+b*(1.-g)-lgDown.rgb*d.y,len);
  return colour*exp(-c*len)+b*single+b*(1.-g)*multi;
}
vec3 lgAir(vec3 colour,float len){return mix(colour,lgHorizon.rgb*.95,1.-exp(-len/lgZenith.w));}
// Seen from below: Snell's window into the sky, total internal reflection
// of the lit bed outside it, Fresnel in between.
vec3 lgBelow(vec3 s,vec3 d,vec3 n,float fp){
  float ci=max(dot(d,n),.02);
  vec3 rr=reflect(d,-n);
  rr.y=min(rr.y,-.02);
  rr=normalize(rr);
  float f=lgFresnel(ci,LG_IOR);
  vec3 up=vec3(0.);
  if(f<1.){
    vec3 rt=refract(d,-n,LG_IOR);
    up=(lgSky(rt)+lgGlint(rt,.012+fp*.6))*(LG_IOR*LG_IOR);
  }
  float tb=lgReceiver(s,rr,lgTraceBed(s,rr,45.),45.);
  vec3 down=tb>0.?lgWater(lgBedRadiance(s+rr*tb,fp+tb*.003),s,rr,tb):lgWater(vec3(0.),s,rr,1e5);
  return f*down+(1.-f)*up;
}
// Seen from above: sky and shore reflection, the refracted lit bed through
// the water column.
vec3 lgAbove(vec3 s,vec3 d,vec3 n,float fp){
  float ci=max(-dot(d,n),.02);
  vec3 rr=reflect(d,n);
  rr.y=abs(rr.y);
  float f=lgFresnel(ci,1./LG_IOR);
  vec3 refl=lgSky(rr)+lgGlint(rr,.02+fp*.6);
  vec3 rt=refract(d,n,1./LG_IOR);
  float tb=lgReceiver(s,rt,lgTraceBed(s,rt,60.),60.);
  vec3 bed=tb>0.?lgWater(lgBedRadiance(s+rt*tb,fp),s,rt,tb):lgWater(vec3(0.),s,rt,1e5);
  return f*refl+(1.-f)*bed/(LG_IOR*LG_IOR);
}
// The camera sits in a small dome port of radius lgLevel.y. Its medium is
// decided per pixel at the port, which yields one clean moving split line.
vec3 lgShade(vec2 uv){
  vec3 eye=lgEye.xyz,d=lgRay(uv);
  float pxa=2.*lgUp.w*lgScreen.w,port=lgLevel.y;
  vec3 p0=eye+d*port;
  float gap=p0.y-lgLevel.x-lgWaves(p0.xz,1.).x;
  bool wet=gap<0.;
  vec4 o=lgOpaqueAt(uv);
  float dist=lgDistance(o.a),has=o.a>1e-5?1.:0.;
  float ts=lgSurface(eye,d,port,min(dist,600.),wet?1.:-1.,pxa);
  vec3 col;
  if(ts>0.){
    vec3 s=eye+d*ts;
    vec3 w=lgWaves(s.xz,lgDetail(ts,pxa));
    vec3 n=normalize(vec3(-w.y,1.,-w.z));
    float fp=ts*pxa;
    if(wet)col=lgWater(lgBelow(s,d,n,fp),p0,d,max(ts-port,0.));
    else col=lgAir(lgAbove(s,d,n,fp),ts);
  }else if(wet)col=lgWater(o.rgb*has,p0,d,max(dist-port,0.));
  else col=has>.5?lgAir(o.rgb,dist):lgSky(d);
  if(wet && lgBedInfo.w>0.){
    // Integrate low-frequency caustics over three short sections of
    // the camera ray, reusing the existing photon field and its mips.
    float extent=min(5.,max(0.,(ts>0.?ts:dist)-port));
    vec2 l=lgSunW.xz/lgSunW.y;
    vec2 start=(p0.xz+l*(lgLevel.x-p0.y))/lgTiles.x;
    vec2 stepRay=(d.xz-l*d.y)*extent/lgTiles.x;
    vec3 mean=max(textureLod(lgCaustic,vec2(.5),16.).rgb,vec3(.01));
    float glow=0.;
    for(int k=0;k<3;k++){
      float t=(float(k)+.5)/3.;
      vec3 beam=textureLod(lgCaustic,start+stepRay*t,4.+t).rgb/mean;
      float focus=lgLayerMix(beam,lgLevel.x-p0.y-d.y*t*extent);
      glow+=min(1.75,max(0.,focus-.77));
    }
    float scatter=lgAbsorb.w*lgSun.w*lgSunW.w*lgBedInfo.w;
    col+=vec3(.071,.22,.262)*scatter*glow*smoothstep(.35,3.8,extent)*(1.+d.y);
  }
  float px=port*pxa;
  float line=1.-smoothstep(.4*px,1.9*px,abs(gap));
  float lip=1.-smoothstep(0.,1.1*px,abs(gap-2.2*px));
  return col*(1.-.62*line)+lgHorizon.rgb*.2*lip;
}
`

export const groundVertexGLSL = /* glsl */`
varying vec3 lgWorld;
varying vec3 lgNormalW;
varying vec3 lgTint;
#ifdef LG_OCCLUSION
varying vec2 lgSandUV;
#endif
#ifdef LG_DETAIL
varying vec3 lgRest;
varying vec3 lgDirection;
varying float lgStrength;
#endif
#ifdef LG_FOLIAGE
attribute vec4 lagoonRoot;
attribute vec4 lagoonHabit;
attribute vec4 lagoonRange;
#if LG_BED_SLOPE
attribute vec2 lagoonSlope;
#endif
uniform vec4 lgLevel;
uniform vec4 lgEye;
#endif
void main(){
  vec3 q=position,n=normal;
  #ifdef LG_OCCLUSION
    lgSandUV=uv;
  #endif
  #ifdef USE_COLOR
    lgTint=color;
  #else
    lgTint=vec3(1.);
  #endif
  #ifdef LG_FOLIAGE
    vec4 r=lagoonRoot,h=lagoonHabit;
    #ifdef LG_DETAIL
      lgRest=position/.089;
      lgDirection=normal;
      lgStrength=clamp(1.04-1.5*h.w,.39,1.);
    #endif
    float t=lgLevel.w,f=uv.x;
    float wave=sin(dot(r.xz,vec2(1.42,.75))-t*1.21265476+f*.86);
    float eddy=sin(dot(r.xz,vec2(-.82,2.4))-t*.74141587+f*.61);
    float load=(.34+.72*wave+.29*eddy)*h.w;
    vec2 bend=vec2(.93,.36)*(load/(1.+.55*load*load));
    mat2 rot=mat2(h.x,h.y,-h.y,h.x);
    vec4 window=lagoonRange;
    float d=distance(lgEye.xyz,(modelMatrix*vec4(r.xyz,1.)).xyz);
    float cover=smoothstep(window.x,window.y,d)*(1.-smoothstep(window.z,window.w,d));
    float size=cover*(1.71-.71*cover);
    vec2 planar=(rot*q.xz+bend*(q.y*f))*size;
    q=r.xyz+vec3(planar.x,q.y*(1.-dot(bend,bend)*f*f*.59)*min(1.,2.*size),planar.y)*r.w;
    vec2 lateral=rot*n.xz;
    n=vec3(lateral.x,n.y-dot(lateral,bend)*f*1.45,lateral.y);
    #if LG_BED_SLOPE
      vec2 slope=lagoonSlope*uv.y;
      q.y+=dot(planar,slope)*r.w;
      n.xz-=slope*n.y;
    #endif
    lgTint*=h.z*mix(.22,1.29,smoothstep(.06,.91,f));
  #endif
  vec4 w=modelMatrix*vec4(q,1.);
  lgWorld=w.xyz;
  lgNormalW=normalize(transpose(inverse(mat3(modelMatrix)))*n);
  gl_Position=projectionMatrix*viewMatrix*w;
}
`
export const groundFragmentGLSL = [
  header(['lgCaustic', 'lgSwell']), library, ground,
  'varying vec3 lgWorld;', 'varying vec3 lgNormalW;', 'varying vec3 lgTint;',
  /* glsl */`
  #ifdef LG_OCCLUSION
    uniform sampler2D lgOcclusion;
    varying vec2 lgSandUV;
  #endif
  #ifdef LG_DETAIL
    uniform sampler2D lgDetail;
    varying vec3 lgRest;
    varying vec3 lgDirection;
    varying float lgStrength;
  #endif
  void main(){
    vec3 tint=lgTint;
    #ifdef LG_OCCLUSION
      tint*=mix(vec3(1.),texture2D(lgOcclusion,lgSandUV).rrr,vec3(1.,.93,.84));
    #endif
    #ifdef LG_DETAIL
      vec3 w=normalize(lgDirection); w*=w;
      vec4 d=texture2D(lgDetail,lgRest.yz)*w.x+texture2D(lgDetail,lgRest.xz)*w.y+texture2D(lgDetail,lgRest.xy)*w.z;
      float shade=(d.a-.5)*.8+(d.b-.5)*.67+(d.g*.32-d.r*.86)*.46;
      tint*=max(.08,1.+shade*lgStrength);
    #endif
    gl_FragColor=lgGround(lgWorld,lgNormalW,tint,dFdx(lgWorld),dFdy(lgWorld));
  }`
].join('\n')

export const compositeVertexGLSL = 'varying vec2 lgCoord; void main(){lgCoord=uv;gl_Position=vec4(position.xy,0.,1.);}'
export const compositeFragmentGLSL = [
  header(['lgCaustic', 'lgSwell', 'lgOpaque', 'lgRipple', 'lgBedMap', 'lgCover']), library, composite,
  'varying vec2 lgCoord;',
  'void main(){gl_FragColor=vec4(lgShade(lgCoord),1.);',
  '#include <tonemapping_fragment>',
  '#include <colorspace_fragment>',
  '}'
].join('\n')

export const glslSources = { library, ground, composite }
