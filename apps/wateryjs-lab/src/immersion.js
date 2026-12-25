import {plumeShader} from './entrainment.js'
// The same irradiance function serves the visible bed, its submerged
// reflection and the view from air. Inputs are world-space receivers.
export const immersion = /* glsl */`
vec3 waCanopy(vec3 d,float lod){
  if(waPort.y<.5)return waSkyLight(d,lod);
  vec3 a=abs(d);
  vec2 panel=vec2(0.);
  vec2 q=vec2(0.);
  if(d.y>max(a.x,a.z)){
    panel=vec2(1.,1.);
    q=d.xz/max(.0001,d.y);
  }else if(-d.y>max(a.x,a.z)){
    panel=vec2(2.,1.);
    q=vec2(d.x,-d.z)/max(.0001,-d.y);
  }else if(a.x>a.z){
    if(d.x>.0){
      panel=vec2(1.,0.);
      q=vec2(d.z,d.y)/a.x;
    }else{
      panel=vec2(0.,1.);
      q=vec2(-d.z,d.y)/a.x;
    }
  }else{
    q=d.xy/max(.0001,a.z);
    if(d.z>.0){
      panel=vec2(2.,0.);
      q=vec2(-q.x,q.y);
    }
  }
  vec2 uv=(panel+vec2(.5)+q*waFilter.x)/vec2(3.,2.);
  float level=clamp(lod+waFilter.y,.0,waFilter.z);
  return read_waAirProbe(uv,level).rgb;
}
// The light-field lookup is parameterised by entry on the mean plane.
// A single backward correction accounts for lateral bending. A finite
// light source regularises the singularity where adjacent rays cross.
float waBundle(vec4 ray,float depth,float softness){
  float j=1.+depth*(ray.z+depth*ray.w);
  return min(4.5,inversesqrt(j*j+softness)) - 1.;
}
// At low sun the inverse footprint spans many incoming rays. Limit
// the coherent part as the footprint and angular spread increase.
float waBundleDepth(float depth){
  float incidence=smoothstep(.04,.9,waSun.y);
  float lensPower=(.74+2.49*incidence)/(.77+1.15*waMotion.z);
  return min(1.05,depth)*lensPower;
}
// Entry of the direct sunlight that reaches receiver r: solve e+d*B(e)=r on
// the mean plane with fixed-point steps on the stored ray field B (offset
// per metre of depth). The CPU twin is sunEntry in transit.js.
vec2 waEntry(vec3 r,float level){
  float d=max(.0,level-r.y);
  vec3 still=refract(-waSun.xyz,vec3(.0,1.,.0),.7501875);
  vec2 b=still.xz/max(.38,-still.y);
  vec2 e=r.xz-b*d;
  if(waPool.z>.0&&d>.0){
    for(int i=0;i<2;i++){
      vec2 uv=(e-waPool.xy)*waPool.z;
      e=r.xz-(b+read_waRays(uv,.0).xy*waMargin(uv))*d;
    }
  }
  return e;
}
// Sun visibility of a receiver: the straight air path above the level, or
// below it the refracted leg to its entry followed by the air path.
float waSunReachAt(vec3 r,vec2 entry,float level,float blur){
  if(waOccU0.w<.5)return 1.;
  if(r.y>=level)return waSunOpen(r,waSun.xyz,.0005,80.,blur);
  vec3 top=vec3(entry.x,level,entry.y);
  vec3 leg=top-r;
  float span=max(.0001,length(leg));
  return waSunOpen(r,leg/span,.0005,span,blur)*waSunOpen(top,waSun.xyz,.0005,80.,blur);
}
float waIrradianceAt(vec3 receiver,vec2 foot,float lightLevel,float width){
  float depth=lightLevel-receiver.y;
  float sun=waSun.w*smoothstep(.02,.31,waSun.y)*(1.-.86*waMotion.w);
  if(sun<.001||depth<=.0||depth>4.||width>.14||waOpt.z<=.0)return 0.;
  // True sun leg from the receiver's own entry, not the vertical depth.
  float lengthIn=length(vec3(receiver.x-foot.x,depth,receiver.z-foot.y));
  vec4 entry=waSite(foot);
  float lod=max(.0,log2(max(.001,width*21.)));
  vec2 drift=waSolar.zw;
  vec4 lens=waSample(foot-drift,waLightA,waTiles.x,max(.0,lod-1.8));
  vec4 lensB=waLightRipples(foot,entry.xy,lod+.16);
  vec4 detail=vec4(0.);
  if(waTiles.z>.0)detail=waSample(foot+drift*.13+waGrain.xy,waLightC,waTiles.z,max(.68,log2(max(.001,width*83.))));
  else detail=waSample(foot*2.83+drift*.96+waGrain.zw,waLightB,waTiles.y,lod+.72);
  float broad=waterBedFocus(vec2(lens.w,lensB.w),lengthIn,1.);
  float narrow=waterBedFocus(vec2(1.,detail.w),lengthIn,1.);
  float light=(.81*broad+.37*narrow+.16*broad*narrow+.33*max(.0,narrow-.41))*waOpt.z;
  if(waPool.z>.0){
    vec3 still=refract(-waSun.xyz,vec3(0.,1.,0.),.7501875);
    vec2 plain=receiver.xz-still.xz*(depth/max(.38,-still.y));
    vec2 uv=(plain-waPool.xy)*waPool.z;
    vec2 hit=(foot-waPool.xy)*waPool.z;
    vec4 initial=read_waRays(uv,.0);
    float d=waBundleDepth(depth);
    vec4 rays=read_waRays(hit,.0);
    float softness=.09+width*9.2+.067*waMotion.z;
    float glow=waBundle(rays,d,softness)+.066;
    glow=mix(glow,waBundle(initial,d,softness+.11)+.10,.25);
    float trust=waMargin(hit)*waMargin(uv)*smoothstep(.0,.13,depth)*(1.-smoothstep(.68,1.64,depth));
    light=mix(light,waOpt.z*(.51*broad+.11*narrow+.72*glow),trust*.89);
  }
  return clamp(light,-.82,4.2)*min(1.,sun*entry.a)*(1.-smoothstep(.056,.139,width))*smoothstep(.002,.17,waOpt.y);
}
float waIrradiance(vec3 receiver,float lightLevel,float width){
  return waIrradianceAt(receiver,waEntry(receiver,lightLevel),lightLevel,width);
}
vec3 waExtinction(){
  return vec3(.32,.107,.079)+vec3(.82,.5,.49)*waTone.w;
}
${plumeShader}
// Light reaching a submerged receiver relative to its dry opaque colour.
// The direct share waTransit.x passes the entry with the Fresnel
// transmission waTransit.y, is extinguished along the refracted sun leg,
// can be blocked and is the only share that caustics modulate. The diffuse
// share follows the depth with an average cosine of about 0.83.
vec3 waLightLeg(vec3 r,vec2 entry,float level,float open,float focus){
  float d=max(.0,level-r.y);
  float leg=length(vec3(entry.x-r.x,d,entry.y-r.z));
  vec3 loss=waExtinction();
  float k=waTransit.x;
  vec3 gain=max(vec3(.0),vec3(1.)+vec3(1.,.987,.85)*(focus/max(.2,k)));
  return exp(-loss*(d*1.2))*(1.-k)+exp(-loss*leg)*gain*(k*waTransit.y*open);
}
vec3 waColumn(vec3 rgb,float path,float towardLight){
  vec3 loss=waExtinction();
  vec3 ambient=waTone.rgb*(.55+.58*towardLight);
  return mix(ambient,rgb,exp(-loss*path));
}
// Scatter sunlight along the actual submerged segment, stopping at
// either the opaque receiver or the first interface. The entry points
// sample the same canopy visibility and ray bundles as the bed lighting.
vec3 waScatter(vec3 eye,vec3 view,float path){
  float sun=waSun.w*smoothstep(.02,.42,waSun.y)*(1.-.91*waMotion.w);
  if(sun<=.001||path<.038||waVolume.w<=.0)return vec3(.0);
  vec3 incoming=refract(-waSun.xyz,vec3(.0,1.,.0),.7501875);
  float alignment=clamp(-dot(view,incoming),.0,1.);
  float phase=.47+.79*alignment+3.1*pow(alignment,14.);
  float span=min(3.9,path);
  if(waPool.z<=.0){
    if(waMedium.w<.5&&waSection.w<.5)return vec3(.0);
    // Closed-form single scattering for views without a light atlas.
    // Cover above the camera and along the ray attenuates incident sun.
    float depth=max(.0,waMedium.x-eye.y);
    float attenuation=.77+.38*max(.0,-view.y);
    float integral=(1.-exp(-attenuation*span))/attenuation;
    float exposure=waSite(eye.xz+view.xz*span*.42).a;
    return waLight.xyz*vec3(.39,.92,.99)*(.086*phase*integral*exp(-.51*depth)*min(sun,1.52)*exposure*waVolume.w);
  }
  float integral=.0;
  float jitter=read_waNoise(view.xy*.43+view.z*vec2(.17,.61),.0).x;
  for(int i=0;i<8;i++){
    float s=(float(i)+.45+.10*jitter)*.125;
    float t=s*s*span;
    vec3 at=eye+view*t;
    float d=max(.0,waMedium.x-at.y);
    vec2 foot=at.xz-incoming.xz*(d/max(.40,-incoming.y));
    vec2 uv=(foot-waPool.xy)*waPool.z;
    vec4 ray=read_waRays(uv,.0);
    float flux=1.+.42*waMargin(uv)*waBundle(ray,waBundleDepth(d),.24);
    float gate=waSite(foot).a;
    // Shafts start only where declared occluders leave the entry sunlit.
    if(waOccU0.w>.5)gate*=waSunOpen(vec3(foot.x,waMedium.x,foot.y),waSun.xyz,.0005,80.,.004);
    integral+=2.*s*gate*flux*exp(-.80*t-.44*d);
  }
  vec3 colour=waLight.xyz*vec3(.46,.93,.91);
  return colour*(integral*span*.125*.055*phase*min(sun,1.52)*waVolume.w);
}
// Sparse suspended flecks. Intersect two stacks of world-aligned planes
// and integrate each tiny grain over the pixel, fading out at both ends.
// No screen-space dust or history follows a rotating camera.
float waFlecks(vec3 start,vec3 ray,float path,float pixel){
  float nz=abs(ray.z);
  if(nz<.24)return 0.;
  float stride=sign(ray.z);
  float tile=floor(start.z/.288)+(.5+.5*stride);
  float sum=.0;
  for(int i=0;i<7;i++){
    float slice=tile+float(i)*stride;
    float t=(slice*.288-start.z)/ray.z;
    if(t>=min(1.69,path))break;
    vec2 p=(start.xy+ray.xy*t)*9.4;
    p+=vec2(.159*sin(1.13097336*waClock.x+slice),.118*cos(.81681409*waClock.x+slice*3.1));
    vec4 r=read_waNoise((floor(p)+vec2(53.,79.)*slice+vec2(.5))*.00390625,.0);
    if(r.z<.68)continue;
    vec2 offset=(fract(p)-vec2(.13)-r.xy*.74)/9.4;
    float size=(.00046+.00104*r.y*r.y)*waTransit.z;
    float footprint=max(.00035,t*pixel*.72);
    float radius=size*size+footprint*footprint+.000009*(1.-smoothstep(.0,.45,t));
    float bright=exp(-dot(offset,offset)/radius)*size*size/radius;
    float fade=smoothstep(.04,.31,t)*(1.-smoothstep(1.07,1.69,t))*smoothstep(.0,.056,path-t);
    sum+=fade*bright*(.33+.67*r.a);
  }
  return sum*smoothstep(.24,.75,nz);
}
vec3 waSuspended(vec3 eye,vec3 view,float path,float pixel){
  if(waOptions.w<=.0||waPort.x<=.0||path<.055)return vec3(.0);
  vec3 start=eye-vec3(waClock.z,0.,waClock.w*4.6);
  float motes=waFlecks(start,view,path,pixel)+waFlecks(start.zyx,view.zyx,path,pixel);
  // The vertical ray misses both upright stacks. Fade in horizontal
  // slices for the close-up lens as the shot turns towards the sky.
  if(waTransit.z>1.&&abs(view.y)>.48){
    float k=smoothstep(.48,.91,abs(view.y))*smoothstep(1.,1.6,waTransit.z);
    motes+=k*waFlecks(start.xzy,view.xzy,path,pixel);
  }
  return vec3(.82,.99,.87)*(.22*waOptions.w*motes)*(.42+.58*min(waSun.w,1.));
}
// In a falling sheet or a turning lip air is carried *above* pool
// level. Bound the cloud by the first exit, then hand off to waAerated.
vec3 waFilmAir(vec3 rgb,vec3 eye,vec3 ray,float path,float pixel){
  if(waWashState.z<=.003||waVolume.w<=.0||waChart.z<=.0||path<.012)return rgb;
  float fall=1.-step(1.5,waChart.x);
  float load=waWashState.z*waChart.z*smoothstep(.0,.11,eye.y-waPlume.z);
  load*=mix(.45+.55*smoothstep(.1,1.3,waWashState.w),smoothstep(.18,1.1,waWashState.w),fall);
  if(load<=.002)return rgb;
  float reach=min(.57,path);
  if(ray.y<-.001)reach=min(reach,(waPlume.z-eye.y)/ray.y);
  if(reach<=.01)return rgb;
  // Two decorrelated projections move with the stream. The short
  // optical path limits the parallax error near a disintegrating edge.
  float t=waClock.x;
  vec3 p=eye+ray*(.49*reach);
  vec2 q=vec2(p.x-.32*p.z,p.y-.58*p.z);
  float lod=max(.0,log2(max(.001,pixel*reach*236.)));
  float mass=read_waNoise(q*1.82+vec2(.13,.96+2.42*fall)*t,lod).a;
  vec2 u=vec2(p.x+.69*p.y,p.z-.41*p.y)+vec2(.06,.12)*(mass-.5);
  float foam=read_waNoise(u*4.8+vec2(.57*fall,-2.61)*t,lod+1.).a;
  float air=read_waNoise(q*16.1+vec2(.38,3.54+2.41*fall)*t,lod+2.35).a;
  float volume=max(.17,.95+2.38*(mass-.5)+1.35*(foam-.5)+.57*(air-.5));
  float opacity=1.-exp(-load*waVolume.w*reach*mix(2.9,8.5,fall)*volume);
  vec3 light=mix(waTone.rgb,waSky.rgb,.23+.24*foam+.16*smoothstep(.57,.76,air));
  return mix(rgb,light*(.42+.59*min(1.2,waSun.w)),opacity);
}
vec3 waBedLight(vec3 rgb,vec3 point,float width){
  vec2 entry=waEntry(point,waMedium.x);
  float open=waSunReachAt(point,entry,waMedium.x,width);
  float focus=waIrradianceAt(point,entry,waMedium.x,width)*open;
  return rgb*waLightLeg(point,entry,waMedium.x,open,focus);
}
float waInterfaceDepth(vec2 uv){
  float d=read_waSheetDepth(uv);
  if(waOpt.w>.5)d=1.-d;
  return waPort.x/((1.-d)+d*(waPort.x/waClip.y));
}
vec3 waDive(vec3 eye,vec3 view,float distanceToBed,vec3 opaque,float exitDistance,float mode,vec2 filmUV){
  float path=distanceToBed;
  vec3 colour=opaque;
  float pixel=waClip.w/max(.001,waLens.y);
  float towardLight=clamp(dot(view,waSun.xyz),.0,1.);
  // Receiver weights for the optical diagnostics: window to the air,
  // resolved reflection (screen, survey) and the probe or column miss.
  float wWindow=.0;
  float wScreen=1.;
  float wSurvey=.0;
  float wProbe=.0;
  if(exitDistance<distanceToBed&&exitDistance<waClip.y*.996){
    path=exitDistance;
    vec3 surface=eye+view*path;
    vec2 p=surface.xz;
    float width=path*pixel/max(.09,abs(view.y));
    float lod=clamp(log2(max(.001,width*21.)),.0,6.);
    vec4 field=waSite(p);
    vec4 weather=waLocalWeather(p);
    vec2 slope=waWindBand(p-waPhase.zw,waBandA,waTiles.x,max(.0,lod-1.8),waTurnA).xy*(.26+.57*weather.x);
    slope+=waMoving(p,field.xy+waInside.xy,lod).xy*(.49+.76*weather.y);
    if(waTiles.z>.0)slope+=waSample(p+waPhase.zw*.13+waGrain.xy,waBandC,waTiles.z,max(.0,log2(max(.001,width*83.)))).xy*.135;
    vec2 q=(p-waBounds.xy)*waBounds.zw;
    vec4 history=vec4(0.);
    if(waDynamics.x>.0){
      vec2 dx=vec2(waDynamics.x,.0);
      vec2 dz=vec2(.0,waDynamics.y);
      float ax=read_waHistory(q+dx,0.).x-read_waHistory(q-dx,0.).x;
      float az=read_waHistory(q+dz,0.).x-read_waHistory(q-dz,0.).x;
      slope+=vec2(ax,az)*waDynamics.zw*(.5*waMargin(q));
      history=read_waHistory(q,0.)*waMargin(q);
    }
    vec4 bank=waBeach(p);
    slope*=mix(.48,1.,smoothstep(.0,.32,bank.x));
    vec2 streak=waTraces(p,width);
    vec4 rest=waRestAt(p);
    slope+=waContactSlope(p,bank,width,field,streak,rest);
    vec3 n=normalize(vec3(slope.x*waOpt.y+waSection.x,-1.,slope.y*waOpt.y+waSection.y));
    float entrained=.0;
    float folded=.0;
    float spraySide=.0;
    float chute=.0;
    vec4 skin=vec4(.0);
    if(waMedium.w>.5&&waChart.x>.5){
      vec4 data=waReadSheet(filmUV);
      vec2 oct=data.xy*2.-vec2(1.);
      float ny=1.-abs(oct.x)-abs(oct.y);
      if(ny<.0)oct=(vec2(1.)-abs(oct.yx))*(step(vec2(0.),oct)*2.-1.);
      vec3 surfaceN=normalize(vec3(oct.x,ny,oct.y));
      if(dot(surfaceN,view)>.0)surfaceN=-surfaceN;
      n=normalize(surfaceN+vec3(slope.x,.0,slope.y)*.71);
      entrained=data.z*waChart.z;
      if(waChart.x>1.5&&waChart.x<2.5){
        // The face seen from the pocket carries the same stretched
        // patches of foam as its top. A vertical fold needs its own UV.
        folded=1.;
        float arc=waChart.w>1.5?data.w:data.w*10.-7.;
        vec2 st=vec2(p.x,arc);
        float footprint=path*pixel/max(.12,abs(dot(surfaceN,view)));
        skin=waRollFilm(st,entrained,footprint);
        vec2 wrinkles=read_waNoise(st*1.76,max(0.,log2(max(.001,footprint*343.)))).xy-vec2(.5);
        vec3 tangent=normalize(vec3(1.,.0,.0)-surfaceN*surfaceN.x+vec3(.0,.0001,.0));
        vec3 perturb=tangent*wrinkles.x+cross(surfaceN,tangent)*wrinkles.y;
        spraySide=clamp(entrained*(.55+.86*skin.x),.0,1.);
        n=normalize(n+perturb*(.18+.53*spraySide));
      }else if(waChart.x<1.5&&data.w<.65){
        entrained=max(.0,(data.z-.37)/.63)*waChart.z;
        float travel=(data.w-.15)/.62;
        float late=max(.0,travel-.5);
        travel=min(travel,.5)+late/max(.01,1.-late/.3);
        chute=smoothstep(-.02,.08,travel);
        vec2 st=vec2(p.x,travel-waChart.y);
        float footprint=path*pixel/max(.12,abs(dot(surfaceN,view)));
        float filterLod=max(.0,log2(max(.001,footprint*365.)));
        float tongue=read_waNoise(st*vec2(.61,.44),filterLod).a-.5;
        vec2 slip=st+vec2(.13,.082)*tongue;
        float fibre=read_waNoise(slip*vec2(2.74,.94),filterLod+.3).a;
        float stria=read_waNoise(slip*vec2(6.6,2.1),filterLod+.78).a;
        vec2 ripple=read_waNoise(slip*vec2(9.2,4.1),filterLod+1.5).xy-vec2(.5);
        vec3 tangent=normalize(vec3(1.,.0,.0)-surfaceN*surfaceN.x+vec3(.0,.0001,.0));
        n=normalize(n+chute*(tangent*(.43*(fibre-.5)+.2*tongue+.19*ripple.x)+
          cross(surfaceN,tangent)*(.32*(stria-.5)+.27*ripple.y)));
        spraySide=clamp(entrained*(.65+.86*fibre+.85*(stria-.5)),.0,1.)*chute;
      }
    }
    float cosI=clamp(dot(-view,n),0.,1.);
    float k=1.-1.776889*(1.-cosI*cosI);
    float snellWindow=smoothstep(.0,max(.0023,pixel*2.15)+.115*spraySide,k);
    float f=waFresnel(sqrt(max(.0,k)));
    vec3 across=refract(view,n,1.333);
    vec3 outside=vec3(0.);
    if(k>.0){
      outside=waCanopy(across,lod);
      if(chute>.0){
        // A shelf a few centimetres beyond the rear face hides the
        // distant environment. Trace the exit ray on the dry capture.
        float gap=-dot(view,waFrame[2])*(path-distanceToBed);
        vec4 dry=waRefract(surface,across,surface.y+5.,min(1.5,distanceToBed),gap);
        vec3 seen=read_waColour(dry.xy,.0).rgb;
        float above=smoothstep(-.21,.17,across.y);
        vec3 fallback=mix(waTone.rgb+waSky.rgb*.093,outside,above);
        float confidence=waMargin(filmUV)*smoothstep(.0,.19,-dot(across,waFrame[2]));
        float local=1.-smoothstep(.28,1.72,distanceToBed);
        fallback=mix(fallback,opaque,.54*local);
        outside=mix(outside,mix(fallback,seen,dry.w*confidence),chute);
      }
      if(folded>.5){
        // Rays leaving a falling lip downward re-enter the pool. The
        // far-side radiance is limited by the water below the cavity.
        float opening=smoothstep(-.19,.26,across.y);
        vec3 pool=waTone.rgb*(.82+.63*field.a)+waSky.rgb*(.045+.13*skin.w);
        outside=mix(pool,outside,opening);
      }
      float disc=pow(max(.0,dot(across,waSun.xyz)),3400.);
      float open=1.;
      if(waOccU0.w>.5)open=waSunOpen(surface,waSun.xyz,.0005,80.,width);
      outside+=waLight.xyz*(disc*waSun.w*field.a*6.*open);
    }
    // Total internal reflection beyond the window: march the reflected
    // ray to the opaque layer, then the survey, then the local probe.
    vec3 bounce=reflect(view,n);
    float floorGuess=.34/max(.06,-bounce.y);
    float facing=-dot(view,waFrame[2]);
    vec4 hit=waRefract(surface,bounce,waMedium.x,floorGuess,facing*(path-distanceToBed));
    vec2 screen=hit.xy;
    vec3 floorPoint=eye+waView(screen)*hit.z;
    float valid=hit.w;
    if(valid<=.0)floorPoint=surface+bounce*floorGuess;
    vec3 bed=read_waColour(screen,0.).rgb;
    float viaSurvey=.0;
    if(waVolume.x>.0&&valid<.999){
      vec4 bedHit=waBedHit(surface,bounce,floorGuess);
      if(bedHit.w>.001){
        // A rejected screen ray can point beyond the far plane. Never
        // blend that invalid position into a valid partial survey return.
        float before=valid;
        valid=mix(valid,1.,bedHit.w);
        float weight=bedHit.w*(1.-before)/max(.001,valid);
        bed=mix(bed,read_waBed(waBedUV(bedHit.xz),0.).rgb,weight);
        floorPoint=mix(floorPoint,bedHit.xyz,weight);
        viaSurvey=weight*valid;
      }
    }
    float travel=length(surface-floorPoint);
    vec3 reflected=waColumn(waBedLight(bed,floorPoint,(travel+path)*pixel),travel,.3);
    float towardBed=smoothstep(.018,.19,-bounce.y);
    vec3 miss=waTone.rgb*.87;
    if(waMedium.w>.5){
      float reach=min(5.,.53/max(.09,-bounce.y));
      miss+=waScatter(surface,bounce,reach);
    }
    float probe=.0;
    if(waPort.y>.5&&valid<.999&&towardBed>.001){
      float leg=.43/max(.1,-bounce.y);
      vec3 returned=waCanopy(bounce,lod)*exp(-waExtinction()*.2);
      miss=mix(miss,waColumn(returned,leg,.3),towardBed);
      probe=towardBed;
    }
    reflected=mix(miss,reflected,valid*towardBed);
    wWindow=(1.-f)*snellWindow;
    colour=mix(reflected,outside,wWindow);
    float resolved=valid*towardBed*(1.-wWindow);
    wSurvey=min(resolved,viaSurvey*towardBed*(1.-wWindow));
    wScreen=resolved-wSurvey;
    wProbe=(1.-valid*towardBed)*probe*(1.-wWindow);
    // Floating leaves sit a few millimetres above the interface. In that
    // thin layer the original camera ray gives better parallax than the
    // distant canopy probe. Reuse the opaque hit, including its silhouette.
    if(view.y>.0&&folded<.5&&chute<.001){
      float gap=distanceToBed-path;
      float touch=1.-smoothstep(.001,.006,gap);
      float nearAir=1.-smoothstep(.012,.036,gap);
      float cover=max(touch,nearAir*wWindow);
      colour=mix(colour,opaque,cover);
      wWindow*=1.-cover;
      wScreen=mix(wScreen,1.,cover);
      wSurvey*=1.-cover;
      wProbe*=1.-cover;
    }
    float foam=waShoreFoam(p,field,history,bank,streak,width,lod,waRestAt(p).w).x;
    if(folded>.5){
      foam=max(foam,clamp(.19*entrained+.94*skin.x,.0,1.));
      vec3 scatter=waTone.rgb+waSky.rgb*(.095+.23*skin.y);
      colour=mix(colour,scatter,spraySide*.63);
    }else if(entrained>.0){
      float air=read_waNoise(p*.79+vec2(.0,.13)*waClock.x,lod).a;
      foam=max(foam,smoothstep(.15,.83,entrained*.69+air*.27));
      foam=max(foam,.77*spraySide);
    }
    if(mode==13.)return vec3(streak.r,streak.g,streak.r);
    vec3 underFilm=waSky.rgb*(.13+.34*field.a);
    if(folded>.5)underFilm*=.47+.57*skin.y;
    colour=mix(colour,underFilm,foam*.86);
    if(mode==8.)return vec3(foam);
    if(mode==9.)return vec3(1.-(1.-f)*snellWindow);
    if(mode==2.)return vec3(.5)+.5*n;
  }else{
    vec3 point=eye+view*distanceToBed;
    float width=distanceToBed*pixel;
    if(mode==7.)return vec3(.32+.29*waIrradiance(point,waMedium.x,width));
    colour=waBedLight(opaque,point,width);
    if(waDynamics.x>.0&&waOptions.w>.0){
      vec2 soil=(point.xz-waBounds.xy)*waBounds.zw;
      float dust=read_waHistory(soil,0.).w*waMargin(soil);
      colour=mix(colour,vec3(.21,.15,.077),dust*waOptions.w);
    }
  }
  if(mode==6.)return vec3(path*.37);
  if(mode==18.)return vec3(1.-wScreen-wSurvey-wWindow-wProbe,wScreen+wSurvey+wProbe*.5,wWindow);
  if(mode==19.)return waRamp(path/1.2);
  if(mode==20.){
    // Same categorical colours as above the surface: screen green, survey
    // blue, probe magenta, sky cyan; the window shows probe or sky.
    vec3 id=vec3(.0,1.,.0);
    float best=wScreen;
    if(wSurvey>best){best=wSurvey;id=vec3(.0,.0,1.);}
    if(wProbe>best){best=wProbe;id=vec3(1.,.0,1.);}
    if(wWindow>best){best=wWindow;id=waPort.y>.5?vec3(1.,.0,1.):vec3(.0,1.,1.);}
    float rest=1.-wScreen-wSurvey-wWindow-wProbe;
    if(rest>best)id=vec3(.04,.12,.14);
    return id;
  }
  vec3 water=waColumn(colour,path,towardLight)+waScatter(eye,view,path)+waSuspended(eye,view,path,pixel);
  if(waOptions.w>.0&&waMedium.z>.0){
    float s=.0;
    for(int j=0;j<int(waInside.w);j++){
      vec4 hit=waHitA;
      vec4 lift=waLift0;
      float bed=waSoilA.x;
      if(j==1){hit=waHitB;lift=waLift1;bed=waSoilA.y;}
      if(j==2){hit=waHitC;lift=waLift2;bed=waSoilA.z;}
      if(j==3){hit=waHitD;lift=waLift3;bed=waSoilB.x;}
      if(j==4){hit=waHitE;lift=waLift4;bed=waSoilB.y;}
      if(j==5){hit=waHitF;lift=waLift5;bed=waSoilB.z;}
      s+=waCloud(eye,view,path,hit,lift,bed);
    }
    vec3 dust=vec3(.22,.15,.077)*(.58+.42*waSun.w);
    water=mix(water,dust,waOptions.w*(1.-exp(-2.2*s)));
  }
  water=waFilmAir(water,eye,view,path,pixel);
  return waAerated(water,eye,view,path,pixel);
}
`
