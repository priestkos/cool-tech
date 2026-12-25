import {shaderPair} from './dialect.js'
import {skyHelpers,paired,footprint} from './ocean-shader.js'
import {burstHelpers,burstKeys} from './burst.js'
import {packSwell,packShade,packCut,packTint,packGlow,packSurfaceKeys,packShadeKeys} from '../ice/pack-shader.js'

export const surfaceKeys=['gauge','eye','span','anchor','fine']
export const lineKeys=[...surfaceKeys,'lens','cell']
export const skyKeys=['eye','sun','light','horizon','zenith','volume','time']
export const shadeKeys=[...surfaceKeys,...skyKeys.filter(k=>k!=='eye'),'look']
// With `scene`, the sea also takes bursts and shows what the host scene holds
// above it (mirror) and below it (behind, with its depth). With `ice`, pack ice
// damps and covers it. Without either, every added term is an empty string.
export const sceneKeys=['clipX','clipY','clipW','pane']
export const seaKeys=(scene,ice)=>{
  const surface=[...surfaceKeys,...(scene?burstKeys:[]),...(ice?packSurfaceKeys:[])]
  return {surface,line:[...surface,'lens','cell'],
    shade:[...surface,...shadeKeys.slice(surfaceKeys.length),...(scene?sceneKeys:[]),...(ice?packShadeKeys:[])],sky:skyKeys}
}
const args=keys=>keys.map(name=>name+':vec4f').join(',')
export function seaShaders(scene=false,ice=false){
const keys=seaKeys(scene,ice),when=(a,b='')=>scene?a:b,iced=(a,b='')=>ice?a:b
const x=iced('*damp.x'),y=iced('*damp.y'),z=iced('*damp.z')
const depthInput=pair=>{
  pair.wgsl=pair.wgsl.replaceAll('$DEPTH','behindZ: texture_depth_2d')
    .replaceAll('$FETCH','textureLoad(behindZ,vec2i(clamp(uv,vec2f(0.),vec2f(.9999))*vec2f(textureDimensions(behindZ))),0)')
  pair.glsl=pair.glsl.replaceAll('$DEPTH','highp sampler2D behindZ').replaceAll('$FETCH','textureLod(behindZ,uv,0.).r')
  return pair
}
const extra=when(burstHelpers)+iced(packSwell)
const displaced=`
fn seaPoint(p:vec3f,${args(keys.surface)},TEX(tiles))->vec4f{
  let labelXZ:vec2f=p.xz+gauge.xy;
  let toPoint:vec3f=vec3f(labelXZ.x,gauge.z,labelXZ.y)-eye.xyz;
  let pitch:f32=max(.52*p.y,.73*length(toPoint)*eye.w);
  let a:vec2f=seaCoord(labelXZ,span.x,anchor.xy,gauge.w);
  let b:vec2f=seaCoord(labelXZ,span.y,anchor.zw,gauge.w);
  let c:vec2f=seaCoord(labelXZ,span.z,fine.xy,gauge.w);
  let u:vec3f=seaTile(a,0,seaLod(pitch,span.x,gauge.w),TEXARG(tiles)).xyz;
  let v:vec3f=seaTile(b,1,seaLod(pitch,span.y,gauge.w),TEXARG(tiles)).xyz;
  let w:vec3f=seaTile(c,2,seaLod(pitch,span.z,gauge.w),TEXARG(tiles)).xyz;
${iced('  let damp:vec3f=packDamp(labelXZ,packEdge,packState);\n')}  let point:vec3f=vec3f(labelXZ.x,gauge.z,labelXZ.y)+u${x}+v${y}+w${z}${when('+vec3f(0.,seaBursts(labelXZ,'+burstKeys+').x,0.)')};
  return vec4f(point,pitch);
}`
const inputs=keys.surface.join(',')
const vertex=paired(`
fn oceanVertex(p:vec3f,${args(keys.surface)},TEX(tiles))->vec4f{
  return seaPoint(p,${inputs},TEXARG(tiles));
}`,footprint+extra+displaced)

// Evaluate the actual height of the cut through the near plane, once per
// dome vertex. A spectral CPU query has a different frequency budget and
// cannot tell which side of a displaced, clipped triangle a ray starts on.
// The two halves of each grid square share exactly the diagonal in oceanGrid.
const line=paired(`
fn seaSensor(dir:vec3f,${args(keys.line)},TEX(tiles))->f32{
  let forward:f32=max(.02,dot(lens.xyz,dir));
  let sensor:vec3f=eye.xyz+dir*(lens.w/forward);
  if(abs(sensor.y-gauge.z)>cell.y || forward<.035){return (sensor.y-gauge.z)*forward;}
  var at:vec2f=sensor.xz-gauge.xy;
  var height:f32=gauge.z;
  var closest:f32=1e10;
  for(var i:i32=0;i<5;i=i+1){
    let node:vec2f=at/cell.x;
    let fraction:vec2f=fract(node);
    var base:vec2f=floor(node)*cell.x;
    var size:f32=cell.x;
    if(fraction.x+fraction.y>1.){
      base=base+vec2f(size);size=-size;
    }
    let p:vec3f=seaPoint(vec3f(base.x,cell.x,base.y),${inputs},TEXARG(tiles)).xyz;
    let a:vec3f=seaPoint(vec3f(base.x+size,cell.x,base.y),${inputs},TEXARG(tiles)).xyz-p;
    let b:vec3f=seaPoint(vec3f(base.x,cell.x,base.y+size),${inputs},TEXARG(tiles)).xyz-p;
    let det:f32=a.x*b.z-a.z*b.x;
    let offsetXZ:vec2f=sensor.xz-p.xz;
    if(abs(det)<.00001*size*size){break;}
    let w:vec2f=vec2f(b.z*offsetXZ.x-b.x*offsetXZ.y,a.x*offsetXZ.y-a.z*offsetXZ.x)/det;
    let bounded:vec2f=max(w,vec2f(.0));
    let uv:vec2f=bounded/max(1.,bounded.x+bounded.y);
    let distanceToFace:f32=length(offsetXZ-uv.x*a.xz-uv.y*b.xz);
    if(distanceToFace<closest){
      closest=distanceToFace;
      height=p.y+uv.x*a.y+uv.y*b.y;
    }
    if(closest<.00005){break;}
    at=base+size*uv+offsetXZ-a.xz*uv.x-b.xz*uv.y;
  }
  return (sensor.y-height)*forward;
}`,footprint+extra+displaced)

const sky=shaderPair(`
fn openSky(direction:vec3f,clearance:f32,${args(skyKeys)})->vec4f{
  let ray:vec3f=normalize(direction);
  let colour:vec3f=seaSky(ray,sun,light,horizon,zenith);
  let mu:f32=clamp(dot(ray,sun.xyz),.0,1.);
  let disc:f32=smoothstep(.999964,.999989,mu)*12.+.37*pow(mu,720.);
  let sky:vec3f=colour+light.xyz*disc*sun.w;
  let dim:f32=exp(-max(.0,-time.z)*.091);
  let depths:vec3f=volume.rgb*dim*(.65+.65*max(.0,ray.y)+.79*mu*mu);
  let under:f32=1.-smoothstep(-.00058,.00058,clearance);
  return vec4f(mix(sky,depths,under),1.);
}`,skyHelpers)

const helpers=footprint+skyHelpers+extra+when(sceneHelpers)+iced(packShade)+`
fn seaReflect(mu:f32)->f32{
  let k:f32=1.-clamp(mu,.0,1.);
  return .02037+.97963*k*k*k*k*k;
}
fn seaMicro(b:vec2f,st:f32,d:f32,TEX(grain))->vec4f{
  let a:vec2f=b+vec2f(-.032,.016)*st;
  let g:vec4f=SAMPLE(grain,a*.625,max(.0,log2(max(.001,d*160.))));
  return g;
}
fn seaTransport(ray:vec3f,leg:f32,rgb:vec3f,depth:f32,volume:vec4f,sun:vec4f)->vec3f{
  let through:vec3f=exp(-vec3f(.42,.179,.125)*leg*volume.w);
  let mu:f32=max(.0,dot(ray,sun.xyz));
  let source:vec3f=volume.rgb*(.65+.65*max(.0,ray.y)+.79*mu*mu)*exp(-depth*.091);
  return mix(source,rgb,through);
}
`
const shade=depthInput(paired(`
fn oceanPixel(pos:vec3f,labelXZ:vec2f,side:f32,${args(keys.shade)},TEX(tiles),TEX(grain)${when(',TEX(mirrorMap),TEX(behind),$DEPTH')}${iced(',TEX(packMap)')})->vec4f{${iced(packCut)}
  let delta:vec3f=pos-eye.xyz;
  let dist:f32=max(.001,length(delta));
  let ray:vec3f=delta/dist;
  // A pixel covers 1/sin(elevation) times its width along the view. Waves
  // shorter than that footprint belong in the roughness, not in the normal.
  let pitch:f32=eye.w*dist*max(.82,pow(max(.016,abs(ray.y)),-.8));
  // Ripples that span many pixels cannot sparkle: keep them at the lens, and
  // keep the broken window seen from below.
  let calm:f32=look.x*smoothstep(.0015,.006,pitch)*step(.0,side);
  let a:vec2f=seaCoord(labelXZ,span.x,anchor.xy,gauge.w);
  let b:vec2f=seaCoord(labelXZ,span.y,anchor.zw,gauge.w);
  let c:vec2f=seaCoord(labelXZ,span.z,fine.xy,gauge.w);
  let k0:f32=seaLod(pitch,span.x,gauge.w);
  let k1:f32=seaLod(pitch,span.y,gauge.w);
  let k2:f32=seaLod(pitch,span.z,gauge.w);
  let h0:vec4f=seaTile(a,0,k0,TEXARG(tiles))${x};
  let h1:vec4f=seaTile(b,1,k1,TEXARG(tiles))${y};
  let h2:vec4f=seaTile(c,2,k2,TEXARG(tiles))${z};
  let grad0:vec4f=seaTile(a,3,k0,TEXARG(tiles))${x};
  let grad1:vec4f=seaTile(b,4,k1,TEXARG(tiles))${y};
  let ripple:vec4f=seaTile(c,5,k2,TEXARG(tiles))${z};
  let grad2:vec4f=ripple*(1.-.6*calm);
  let m0:vec4f=seaTile(a,6,k0,TEXARG(tiles))${x}${y};
  let m1:vec4f=seaTile(b,7,k1,TEXARG(tiles))${y}${y};
  let m2:vec4f=seaTile(c,8,k2,TEXARG(tiles))${z}${z};
  ${when('let hit:vec4f=seaBursts(labelXZ,'+burstKeys+');')}
  let jac:vec4f=grad0+grad1+grad2${when('+vec4f(hit.yz,0.,0.)')};
  let xz:f32=h0.w+h1.w+h2.w*(1.-.6*calm);
  let det:f32=(1.+jac.z)*(1.+jac.w)-xz*xz;
  let lost:f32=max(.0,m0.z+m1.z+m2.z-dot(grad0.xy,grad0.xy)-dot(grad1.xy,grad1.xy)-dot(grad2.xy,grad2.xy));
  let st:vec2f=labelXZ+fine.zw;
  let film:vec4f=seaMicro(st,time.x,pitch,TEXARG(grain));
  let micro:vec2f=(film.xy-vec2f(.5))*.145*light.w*(1.-.75*calm)*(1.-smoothstep(.012,.14,pitch))${iced('*max(.55,damp.z)')};
  // Complete Lagrangian tangents include both derivatives of horizontal
  // displacement. Use filtered slope variance only for unresolved waves.
  let tx:vec3f=vec3f(1.+jac.z,jac.x+micro.x,xz);
  let tz:vec3f=vec3f(xz,jac.y+micro.y,1.+jac.w);
  let n0:vec3f=normalize(cross(tz,tx)+vec3f(.0,.0001,.0));
  var normal:vec3f=n0;
  // Above water a shading normal that leans away from the eye belongs to a
  // crest seen edge-on. Turn it only as far as that edge: a flipped normal
  // looks straight at the bright sky and draws a dashed line along the mesh.
  let away:f32=dot(normal,ray);
  if(side<.0){if(away>.0){normal=-normal;}}
  else{if(away>-.02){normal=normalize(normal-ray*(away+.02));}}
  let mu:f32=clamp(dot(normal,-ray),.0,1.);
  let peak:f32=smoothstep(.28,.65,1.-det)*smoothstep(-.12,.52,pos.y-gauge.z);
  let coverage:f32=m0.x+.56*m1.x+.24*m2.x;
  let age:f32=(m0.y+.56*m1.y+.24*m2.y)/max(.006,coverage);
  let shift:vec2f=st+vec2f(-.20,.04)*time.x;
  let wisps:vec4f=SAMPLE(grain,shift*vec2f(.125,.375)+.035*micro,max(.0,log2(max(.001,pitch*65.))));
  let lace:f32=clamp(.65+.88*(wisps.b-.5)+.74*(film.b-.5)+.54*(film.a-.5),.03,1.22);
  let recent:f32=max(peak*.91,coverage*(.96-.19*smoothstep(.12,2.4,age)));
  let patches:f32=smoothstep(.25,.98,recent*lace+.18*recent);
  ${when('var','let')} white:f32=mix(patches,.64*recent,smoothstep(.13,1.54,pitch));
  ${when(`let collar:f32=smoothstep(.16,.95,hit.w*(.12+1.25*lace));
  white=max(white,.9*collar);
  let air:f32=clamp(white+.16*coverage+.3*hit.w,0.,1.);`,'let air:f32=clamp(white+.16*coverage,.0,1.);')}
  if(time.y>.5){
    if(time.y<1.5){return vec4f(vec3f(.5)+vec3f(h0.y*.38,h1.y*2.7,h2.y*13.),1.);}
    if(time.y<2.5){return vec4f(clamp(1.-det,.0,1.),clamp(.4*det,.0,1.),peak,1.);}
    if(time.y<3.5){return vec4f(vec3f(k0,k1,k2)/7.,1.);}
    if(time.y<4.5){return vec4f(coverage,age*.47,peak,1.);}
    return vec4f(.5*n0+vec3f(.5),1.);
  }
  let mirror:vec3f=reflect(ray,normal);
  let direct:f32=sun.w*smoothstep(.0,.21,sun.y);
  if(side<.0){
    let escape:f32=1.-1.776889*(1.-mu*mu);
    let soften:f32=.041+.55*sqrt(lost+.004);
    let window:f32=smoothstep(-soften,soften,escape);
    let outRay:vec3f=refract(ray,normal,1.333);
    let transmit:f32=window*(1.-seaReflect(sqrt(max(.0,escape))));
    let sunshine:f32=pow(max(.0,dot(outRay,sun.xyz)),900.)*direct;
    let above:vec3f=seaSky(outRay,sun,light,horizon,zenith)+light.xyz*sunshine;
    let shafts:f32=pow(max(.0,dot(ray,sun.xyz)),6.)*(.46+.45*wisps.b+.23*film.b);
    let lower:vec3f=volume.rgb*(.52+.57*max(.0,mirror.y)+.42*max(.0,dot(mirror,sun.xyz))+air+1.3*shafts);
    ${iced('var','let')} inside:vec3f=mix(mix(lower,above,transmit),horizon.rgb*(.44+.19*film.b),air*.78);${iced(packGlow)}
    return vec4f(seaTransport(ray,dist,inside,max(.0,-time.z),volume,sun),1.);
  }
  let face:f32=clamp(dot(normal,sun.xyz),.0,1.);
  let diffuse:f32=.35+.65*face;
  let height:f32=clamp((pos.y-gauge.z)*span.w,-1.,2.);
  let litCrest:f32=smoothstep(.17,1.37,height)*(.4+.6*smoothstep(-.39,.45,dot(ray,sun.xyz)));
  let froth:f32=min(1.,.51*air+.31*max(.0,1.-det));
  let underwater:vec3f=volume.rgb*(.52+.51*diffuse+.15*height)+vec3f(.011,.074,.069)${iced('*vec3f(.6,.62,1.15)')}*litCrest*direct+
      vec3f(.043,.144,.147)*froth;
  ${when('var','let')} reflected:vec3f=seaSky(mirror,sun,light,horizon,zenith);
  let slopeVar:f32=.00037+.00051*light.w*(1.+smoothstep(.012,.14,pitch))+.54*lost;
  let fresnel:f32=seaReflect(sqrt(mu*mu+slopeVar*(1.+3.*calm)))*(1.-.53*sqrt(slopeVar));
  ${when(`var open:f32=1.;
  if(pane.w>.5){
    // Where the mirrored ray lands depends on the distance of what it hits.
    // Banks stand far away: take the reach that grows with the view.
    let reachOut:f32=14.+.75*dist;
    let spot:vec3f=pos+mirror*reachOut;
    let at:vec2f=seaPane(vec3f(spot.x,2.*gauge.z-spot.y,spot.z),clipX,clipY,clipW,pane);
    // The mirrored camera stands upside down.
    let st:vec2f=vec2f(at.x,1.-at.y);
    let blur:f32=clamp(log2(1.+sqrt(slopeVar)*420.*reachOut/(reachOut+dist))-1.6,0.,5.);
    let seen:vec4f=SAMPLE(mirrorMap,st,blur);
    let edge:f32=smoothstep(0.,.03,st.y)*(1.-smoothstep(.97,1.,st.y));
    let solid:f32=clamp(seen.a,0.,1.)*edge;
    reflected=mix(reflected,seen.rgb/max(.02,seen.a),solid);
    open=1.-solid;
  }`)}
  let sunCos:f32=clamp(dot(mirror,sun.xyz),.0,1.);
  let specular:f32=exp((sunCos-1.)/(2.*slopeVar))*.018/(.00052+slopeVar);
  let visibility:f32=smoothstep(.01,.17,face)*(.17+.83*smoothstep(-.84,.23,height));
  let skyLit:vec3f=reflected+light.rgb*(specular*visibility*direct${when('*open')});
  ${when('var','let')} subsurface:vec3f=underwater*(.72+.28*light.w);
  ${when(`let along:f32=dot(clipW,vec4f(pos,1.));
  let straight:vec2f=seaPane(pos,clipX,clipY,clipW,pane);
  // How far a wavelet shifts what lies behind it grows with the water between:
  // a shallow shoulder hardly moves, a deep keel sways.
  let first:f32=seaBehindDepth(straight,pane,behindZ)-along;
  let sight:f32=clamp(first*dist/max(.01,along),0.,16.);
  let into:vec3f=normalize(mix(ray,refract(ray,normal,.75),.38));
  var bent:vec2f=seaPane(pos+into*sight,clipX,clipY,clipW,pane);
  // Nothing is known beyond the picture, so the shift fades towards its border.
  let inset:vec2f=min(straight,vec2f(1.)-straight);
  bent=clamp(mix(straight,bent,smoothstep(0.,.3,min(inset.x,inset.y))),vec2f(.001),vec2f(.999));
  var deep:f32=seaBehindDepth(bent,pane,behindZ)-along;
  if(deep<0.){bent=straight;deep=seaBehindDepth(bent,pane,behindZ)-along;}
  if(deep>0. && deep<160.){
    let body:vec4f=SAMPLE(behind,bent,0.);
    // The light comes down first, then back along the view.
    let leg:f32=deep*dist/max(.01,along)*(1.+.8*max(0.,-ray.y));
    let through:vec3f=exp(-vec3f(.30,.062,.034)*leg*volume.w)*body.a;
    subsurface=mix(subsurface,body.rgb,through*(1.-.8*air));
  }`)}
  let water:vec3f=mix(subsurface,skyLit,clamp(fresnel,.0,1.));
  let bubbles:vec3f=(horizon.rgb*.57+light.rgb*(.23+.46*face)*direct)*(.75+.41*film.a);
  ${iced('var','let')} foam:vec3f=mix(water,bubbles,air);${iced(packTint)}
  let haze:f32=1.-exp(-time.w*dist*(1.+.14*height));
  return vec4f(mix(foam,seaSky(ray,sun,light,horizon,zenith),haze),1.);
}`,helpers))
return {vertex,line,sky,shade,keys}
}
const sceneHelpers=`
fn seaPane(p:vec3f,clipX:vec4f,clipY:vec4f,clipW:vec4f,pane:vec4f)->vec2f{
  let q:vec4f=vec4f(p,1.);
  let st:vec2f=vec2f(dot(clipX,q),dot(clipY,q))/max(.001,dot(clipW,q));
  return vec2f(.5+.5*st.x,.5+.5*st.y*pane.z);
}
fn seaBehindDepth(uv:vec2f,pane:vec4f,$DEPTH)->f32{
  let z:f32=$FETCH;
  return pane.x*pane.y/(pane.y-z*(pane.y-pane.x));
}`
