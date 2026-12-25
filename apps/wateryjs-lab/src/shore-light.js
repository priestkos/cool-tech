// Everything is anchored in world XZ. The same signed contour and
// advancing front drive the contact slope, clustered air and wet film.
export const shoreline=/* glsl */`
vec2 waTraces(vec2 p,float width){
  if(waDrift.x<=.0||width>.15)return vec2(.0);
  vec2 q=(p-waBounds.xy)*waBounds.zw;
  float level=max(.0,log2(max(.001,width*waDrift.x*.91)));
  return read_waSheet(q,level).rg*waMargin(q);
}
vec2 waContactSlope(vec2 p,vec4 bank,float width,vec4 field,vec2 traces,vec4 rest){
  float d=bank.x;
  if(waPort.w<=.0||d<-.095||width>.18)return rest.yz;
  float t=waClock.x;
  vec2 normal=bank.yz;
  float a=3.51858377*t+7.82*d+p.x*1.76-p.y*.57;
  float b=4.71238898*t+11.7*d-p.x*2.15+p.y*1.61;
  vec2 ripple=.66*cos(a)*(normal*7.82+vec2(1.76,-.57));
  ripple+=.34*cos(b)*(normal*11.7+vec2(-2.15,1.61));
  ripple*=(.005+.019*waMotion.z)*(1.-smoothstep(.064,.51,d));
  float lip=.137*exp(-abs(d)/.021)*(1.-smoothstep(.006,.048,width));
  float force=smoothstep(.05,.81,length(field.xy));
  float bow=sin(37.*d+.72*sin(a))*exp(-abs(d)*13.)*(.041*bank.a+.027*force);
  // Short standing ripples ride on the cushion ahead of a stone. They
  // need the pressure rise, so quiet water and the lee stay free of them.
  float cushion=smoothstep(.0006,.006,rest.x)*exp(-max(.0,d)*9.)*(1.-smoothstep(.004,.02,width));
  bow+=cushion*.075*sin(118.*d+1.9*sin(a)+p.x*13.1+p.y*7.7)*(.55+.45*sin(b+p.x*9.7));
  vec2 edge=ripple*.71-normal*(lip+bow);
  float roll=waDrift.w*smoothstep(.0,.48,field.z);
  if(waDrift.z>.5&&(d<.62&&waRest.x<=.0||roll>.001)&&width<.087){
    vec2 h=vec2(.036,.0);
    vec2 east=waSite(p+h).xy;
    vec2 west=waSite(p-h).xy;
    vec2 south=waSite(p+h.yx).xy;
    vec2 north=waSite(p-h.yx).xy;
    vec2 gradient=vec2(waHead(east)-waHead(west),waHead(south)-waHead(north))/.072;
    float curl=(east.y-west.y-south.x+north.x)/.072;
    vec2 radial=vec2(field.y,-field.x);
    vec2 swirl=radial*(.083*clamp(curl*.24,-1.,1.));
    float extent=roll;
    if(waRest.x<=.0)extent=max(roll,1.-smoothstep(.19,.62,d));
    edge+=(gradient*.89+swirl*(1.+.45*roll))*extent*(1.-smoothstep(.023,.087,width));
  }
  // A low, broad shoulder in the reflection follows the same passing
  // streak as the air cells. Leave the open-water spectrum untouched.
  if(waDrift.x>.0&&traces.y>.001){
    vec2 side=vec2(-field.y,field.x)/max(.1,length(field.xy));
    edge+=side*.018*traces.y*sin(p.x*13.7+p.y*17.3+t*1.32);
  }
  return waPort.w*edge*(1.-smoothstep(.027,.16,width))+rest.yz;
}
// Follow a local arc over a short interval, then blend two staggered
// origins. This moves the fine pores with the long-lived pathline, even
// while it rounds a stone. Only the larger structures use a global atlas.
vec2 waCellOrigin(vec2 p,vec2 velocity,float dt,float drift){
  vec2 travel=velocity;
  if(drift>.5)travel=mix(velocity,waSite(p-velocity*(.5*dt)).xy,.91);
  return p-travel*dt;
}
vec3 waShoreFoam(vec2 p,vec4 field,vec4 history,vec4 bank,vec2 traces,float width,float lod,float share){
  if(waPort.z<=0.||width>.16||bank.x<-.19)return vec3(.0);
  float d=bank.x;
  if(d>.34&&traces.y+traces.x<.004)return vec3(.0);
  float drift=step(.5,waDrift.x);
  float speed=length(field.xy);
  float force=smoothstep(.04,.77,speed);
  float t=waClock.x;
  vec2 normal=bank.yz;
  vec2 tangent=vec2(normal.y,-normal.x);
  float wash=waWash(p,d);
  float surge=.5+.5*sin(3.51858377*t+7.82*d+p.x*1.76-p.y*.57);
  float shelter=read_waNoise(p*.21+normal*.037,.0).a;
  vec2 stream=field.xy;
  if(drift<.5)stream=.58*(field.xy-normal*dot(normal,field.xy)*.79)+.017*tangent;
  float a=fract(t*1.12);
  float b=fract(a+.5);
  float ease=abs(2.*a-1.);
  float blend=ease*ease*(3.-2.*ease);
  vec2 offset=normal*(wash*.73)+tangent*(.009*sin(2.513274*t+p.x*2.7-p.y*3.1));
  float contact=1.-smoothstep(.0,.143,abs(d));
  vec2 anchor=p-offset*contact*(1.-.77*drift);
  vec2 first=waCellOrigin(anchor,stream,(a-.5)*.892857,drift);
  vec2 second=waCellOrigin(anchor,stream,(b-.5)*.892857,drift);
  float fineLod=max(.0,log2(max(.001,width*1210.)));
  float islands=read_waNoise(p*.44+offset*.53,lod).a;
  vec2 primary=vec2(read_waNoise(first*1.31,lod).a,read_waNoise(first*4.83,fineLod+.58).a);
  vec2 secondary=vec2(read_waNoise(second*1.31,lod).a,read_waNoise(second*4.83,fineLod+.58).a);
  vec2 pattern=mix(primary,secondary,blend);
  float clump=pattern.x;
  float grain=pattern.y;
  // A broken film clings to the contour, with a much wider apron on
  // the shoulders and intermittent swash in quiet coves.
  float wet=d+wash*1.16+.034*(clump-.5)+.015*(grain-.5);
  float pocket=smoothstep(.34,.69,mix(shelter,islands,.57)+.076*bank.w);
  float impact=clamp(bank.w*.91+force*.33+drift*field.z*.38,.0,1.);
  float energy=.22+.41*waMotion.z+.45*impact+.27*surge;
  float reach=.005+(.021+.038*energy+.036*impact)*pocket+.028*history.z;
  reach*=.4+.6*share;
  reach*=mix(.82,1.,smoothstep(.07,.46,impact));
  float swash=1.-smoothstep(.001,reach+.009,abs(wet-.009));
  float rim=1.-smoothstep(.0,.0045+width*.47,abs(wet-.009-.68*reach));
  // A stone in a current keeps foam only where the flow leaves it: the
  // static page thins the rest until the film tears along its islands.
  float neck=1.-smoothstep(.001,.012+width*.37,abs(wet-.004));
  float stock=swash*(.012+.32*pocket+.28*energy)+rim*.20*energy+neck*.15;
  stock+=contact*(.17*history.z+.105*impact);
  stock*=share*(.63+.37*smoothstep(.27,.69,.46*islands+.54*clump+.13*impact));
  float knots=(clump-.5)*.56+(grain-.5)*.54+(islands-.5)*.36;
  float deposit=smoothstep(.125,.74,stock+knots)*smoothstep(.015,.22,stock);
  // Preserve the small separated islands after leaving the bank. The
  // second channel records the softer envelope around the tracked air.
  float veil=traces.y;
  float loose=waDrift.w*smoothstep(.08,.38,d);
  float cluster=clamp((.74+.11*loose)*traces.x+(.26+.085*loose)*veil,.0,1.);
  float scatter=smoothstep(.008,.22,cluster);
  float moving=clamp(cluster*(.58+.97*grain)+scatter*(.42*(grain-.5)+.28*(clump-.5)),.0,1.);
  float turning=smoothstep(.026,.37,field.z);
  moving*=1.-loose*(1.-turning)*(.12+.32*(1.-smoothstep(.32,.68,clump)));
  float cover=deposit+(1.-deposit)*moving;
  if(cover<.001)return vec3(.0);
  // Resolve bubble walls only where their projected size is legible.
  // Stretch small gaps along the film. Advect each offset with its own
  // parcel before blending, so there is no seam when a phase restarts.
  float cellScale=5.84+waDrift.w*5.61;
  float cellLod=fineLod+waDrift.w*.91;
  vec2 warp=vec2(.198,.088)*waDrift.w;
  vec2 firstCell=first*cellScale+(primary-vec2(.5))*warp;
  vec2 secondCell=second*cellScale+(secondary-vec2(.5))*warp;
  vec4 cells=mix(read_waBubbles(firstCell,cellLod),read_waBubbles(secondCell,cellLod),blend);
  float pores=.89-1.08*cells.x+.60*cells.y+.21*(cells.z-.5)+.31*(cells.w-.5);
  float dust=smoothstep(.22,.72,grain+.46*(cells.z-.5)+.25*(cells.w-.5));
  float lace=clamp(pores*(.54+.62*dust+.19*grain),.0,1.);
  // Fibres tear in patches as the roll unwinds. Retain the filtered
  // base film inside individual gaps, even as the edges disintegrate.
  float threads=smoothstep(.22,.74,.62*grain+.38*clump);
  lace=mix(lace,lace*(.64+.24*threads)+.12*threads,waDrift.w);
  cover*=1.-waDrift.w*(1.-threads)*(.18+.29*loose);
  float airy=cover*(.45+.70*lace);
  float broken=mix(cover*lace,airy,.35*smoothstep(.23,.82,cover));
  float mask=clamp(broken*waPort.z,.0,.98)*(1.-smoothstep(.032,.15,width));
  return vec3(mask,lace,clamp(.59*stock+.48*veil,.0,1.));
}
float waWetMask(vec3 p,vec4 bank,float grain){
  // The newly exposed strip stays wet through the retreat of the wash.
  float rise=waWash(p.xz,bank.x);
  float phase=3.51858377*waClock.x+7.82*bank.x+p.x*1.76-p.z*.57;
  float pulse=4.71238898*waClock.x+11.7*bank.x-p.x*2.15+p.z*1.61;
  float height=(.005+.019*waMotion.z)*waPort.w;
  float lag=(.66*sin(phase-.91)+.34*sin(pulse-1.22))*height;
  float earlier=(.66*sin(phase-1.83)+.34*sin(pulse-2.45))*height;
  float held=max(rise,max(lag-.0019,earlier-.0047));
  float stop=.025+.061*grain+.039*bank.a;
  return (1.-smoothstep(.003,stop+.029,p.y-waEye.w-held))*(1.-smoothstep(.15,.43,abs(bank.x)));
}
// Shore memory (shore-memory.js): seconds since the last wetting in 16
// height bins, the highest run-up and up to four retained hollows.
float waShoreAge(float i){
  vec4 q=waShore0;
  if(i>3.5)q=waShore1;
  if(i>7.5)q=waShore2;
  if(i>11.5)q=waShore3;
  float j=i-4.*floor(i*.25+.01);
  float a=q.x;
  if(j>.5)a=q.y;
  if(j>1.5)a=q.z;
  if(j>2.5)a=q.w;
  return a;
}
// x: film fraction with the CPU life time, y: freshness of the film.
vec2 waMemoryFilm(vec3 p,float grain,float speck){
  if(waShoreState.x<.5||p.y>waShoreRange.z+.006)return vec2(.0);
  float u=clamp((p.y-waShoreRange.x)*waShoreRange.y,.0,15.);
  float b=min(14.,floor(u));
  float age=mix(waShoreAge(b),waShoreAge(b+1.),u-b);
  float porosity=.55+.55*speck+.35*grain;
  float life=waShoreRange.w*porosity*(1.+2.5*exp(-max(.0,p.y-waEye.w)/waShoreState.y));
  float cap=1.-smoothstep(waShoreRange.z-.004,waShoreRange.z+.006,p.y);
  return vec2(exp(-age/life)*cap,exp(-age/.8)*cap);
}
float waRim(vec3 p,vec4 shape,vec4 water){
  if(water.z<.5)return .0;
  vec2 e=(p.xz-shape.xy)*shape.zw;
  float inside=1.-smoothstep(.82,1.07,max(abs(e.x),abs(e.y)));
  return inside*(1.-smoothstep(water.x+.002,water.x+.016,p.y));
}
float waHollowRim(vec3 p){
  return max(max(waRim(p,waHollow0,waHollowLevel0),waRim(p,waHollow1,waHollowLevel1)),
    max(waRim(p,waHollow2,waHollowLevel2),waRim(p,waHollow3,waHollowLevel3)));
}
vec3 waWetGround(vec3 rgb,vec3 p,vec3 view){
  float memory=step(.5,waShoreState.x);
  float top=max(.24,(waShoreRange.z-waEye.w+.01)*memory);
  if(waBankBounds.z<=0.||p.y-waEye.w>top||p.y-waEye.w<-.055)return rgb;
  vec4 bank=waBeach(p.xz);
  float band=step(-.48,bank.x)*step(bank.x,.42);
  if(band<.5&&memory<.5)return rgb;
  float grain=read_waNoise(p.xz*.87+vec2(p.y*.54),.45).a;
  float film=.0;
  vec4 rest=waRestAt(p.xz);
  if(band>.5){
    if(waRest.x<=.0)film=waWetMask(p,bank,grain);
    else{
      // The current has piled the level up here and keeps lapping. The dark
      // band rides on that level with a wide, uneven upper edge.
      float uneven=read_waNoise(p.xz*.31+vec2(p.y*.2),.0).a;
      float top=rest.x+.008+.1*abs(rest.x)+.05*uneven*uneven;
      film=(1.-smoothstep(top-.009,top+.009,p.y-waEye.w+.016*(grain-.5)))*(1.-smoothstep(.15,.43,abs(bank.x)));
    }
  }
  float fresh=.0;
  if(memory>.5){
    // Never wet above the highest run-up. Retained film dries per cell
    // with its porosity, so the dark edge breaks up instead of sliding.
    film*=1.-smoothstep(waShoreRange.z-.002,waShoreRange.z+.008,p.y);
    float speck=read_waNoise(p.xz*.195,.0).r;
    vec2 held=waMemoryFilm(p,grain,speck);
    float ragged=smoothstep(.17,.43,held.x+.22*(grain-.5)+.12*(speck-.5));
    float rim=waHollowRim(p);
    film=max(film,max(ragged*(.62+.38*held.x),rim));
    fresh=max(held.y*ragged,rim*.6);
  }
  if(waOptions.y==15.)return vec3(film);
  float side=clamp(-dot(view.xz,bank.yz),.0,1.);
  float toe=1.-smoothstep(.0,.034,abs(p.y-waEye.w-waWash(p.xz,bank.x)));
  float gloss=pow(1.-side,4.)*(.009+.026*toe)*grain;
  vec3 dark=rgb*(.45+.29*grain-.094*toe);
  if(memory>.5){
    // A fresh film is a thin mirror at grazing angles; old damp gravel is matte.
    // Water in the pores: darker and more saturated than dry gravel.
    float luma=dot(dark,vec3(.3,.59,.11));
    dark=max(vec3(.0),mix(vec3(luma),dark,1.2))*.86;
    vec3 shine=waSkyLight(reflect(view,vec3(.0,1.,.0)),2.5);
    float glancing=pow(1.-clamp(-view.y,.0,1.),3.);
    dark=mix(dark,dark*.8+shine*.42*glancing,fresh*(.35+.65*grain));
  }
  return mix(rgb,dark+waSky.rgb*gloss,film);
}
`
// Retained water in hollows above the stream level. The visible outline
// comes from the opaque depth (ground below the pond surface), the
// rectangle only bounds the connected wet cells. A more restrictive
// ellipse would clip the corners of a crooked hollow.
export const shorePonds=/* glsl */`
vec3 waPondHit(vec3 start,vec3 sight,vec3 base,float z,vec4 shape,vec4 water){
  if(water.z<.5||base.y>=water.x||sight.y>=-.00001)return vec3(.0);
  float travel=(start.y-water.x)/(-sight.y);
  if(travel<=.0||travel>=z)return vec3(.0);
  vec3 at=start+sight*travel;
  vec2 e=(at.xz-shape.xy)*shape.zw;
  vec2 f=(base.xz-shape.xy)*shape.zw;
  vec2 extent=max(abs(e),abs(f));
  float bound=max(extent.x,extent.y);
  if(bound>=1.)return vec3(.0);
  return vec3(travel,water.x,bound);
}
// All hollows share one set of optical calculations. Select the first
// valid surface before tracing a reflection or evaluating the ripples.
vec4 waPonds(vec3 colour,vec3 start,vec3 sight,vec3 view,vec3 base,float z){
  vec3 hit=waPondHit(start,sight,base,z,waHollow0,waHollowLevel0);
  if(hit.x<=.0)hit=waPondHit(start,sight,base,z,waHollow1,waHollowLevel1);
  if(hit.x<=.0)hit=waPondHit(start,sight,base,z,waHollow2,waHollowLevel2);
  if(hit.x<=.0)hit=waPondHit(start,sight,base,z,waHollow3,waHollowLevel3);
  if(hit.x<=.0)return vec4(colour,.0);
  float travel=hit.x;
  vec3 at=start+travel*sight;
  float bound=hit.z;
  float depth=hit.y-base.y;
  float width=min(.85,travel*waClip.w/(max(.04,-view.y)*waLens.y));
  float lod=max(.0,log2(max(.001,width*21.)));
  // Sheltered: only the short wind ripples, strongly damped.
  vec4 ripple=waSample(at.xz*1.9+waPhase.zw*.21,waBandB,waTiles.y,lod+.4);
  vec2 slope=ripple.xy*(.045+.15*waMotion.z)*(1.-smoothstep(.02,.2,width));
  if(waMotion.w>.001&&width<.063){
    vec3 drops=waDrops(at.xz*2.75,waClock.x*1.83,width);
    slope+=drops.xy*waMotion.w*.4;
  }
  vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 mirror=reflect(view,normal);
  float fresnel=waFresnel(clamp(dot(-view,normal),.0,1.));
  vec3 sky=waSkyLight(mirror,min(4.,.4+.85*lod));
  vec4 local=waTrace(at,mirror,travel,hit.y);
  vec3 reflection=mix(sky,local.rgb,local.a);
  vec3 down=refract(view,normal,.7501875);
  float path=depth/max(.3,-down.y);
  vec3 trans=exp(-waExtinction()*path*1.6);
  // Fines settle in a still hollow: a soft, slightly lighter silt floor.
  float settle=smoothstep(.004,.03,depth)*(.45+.4*read_waNoise(base.xz*1.7,lod).a);
  vec3 floorColour=mix(colour,vec3(.16,.13,.085)*(.35+.65*waSun.w*smoothstep(.0,.2,waSun.y)),settle*.55);
  vec3 bed=floorColour*trans*.9+waTone.rgb*(1.-exp(-path*(waTone.a+.57)))*.55;
  float direct=clamp(waSun.w*smoothstep(.0,.08,waSun.y)*(1.-.91*waMotion.w),.0,1.);
  float cosine=clamp(dot(mirror,waSun.xyz),.0,1.);
  float spec=pow(cosine,1900.)*.72+pow(cosine,16000.)*9.;
  vec3 lit=mix(bed,reflection,fresnel)+waLight.xyz*spec*direct*.6*(1.-.87*local.a);
  // The meniscus where the pond thins out on the gravel: a dark wetted
  // line with a thin bright skin of sky just inside it.
  float edge=1.-smoothstep(.0,.0022+.4*width,depth);
  float bend=(depth-.0035-.6*width)/(.0018+.4*width);
  float skin=exp(-bend*bend);
  lit=mix(lit,colour*.55,edge*.5)+sky*.05*skin*(1.-edge);
  float cover=smoothstep(.0,.0009+.1*width,depth)*(1.-smoothstep(.88,1.,bound));
  return vec4(mix(colour,lit,cover),cover);
}
`
