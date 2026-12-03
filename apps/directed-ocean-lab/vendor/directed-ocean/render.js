const OceanRender = OceanCompute.common + `
@group(0) @binding(1) var<storage,read> field:array<vec4f>;
@group(0) @binding(2) var<storage,read> body:array<vec4f>;
@group(0) @binding(3) var detailMaps:texture_2d_array<f32>;
@group(0) @binding(4) var detailSampler:sampler;
@group(0) @binding(5) var foamTex:texture_2d<f32>;
@group(0) @binding(6) var<storage,read> particles:array<vec4f>;
` + OceanCompute.sample + `
struct Varyings {
  @builtin(position) screen:vec4f,
  @location(0) world:vec3f,
  @location(1) local:vec3f,
  @location(2) extra:vec2f,
}
// Camera 16 m up and 23 m back from the focus, with a 45° vertical field of view.
const FOCUS=vec3f(0,0,-3);
const FOCAL=2.41421356;
fn cameraRight()->vec3f { return vec3f(cos(p.bearing),0,sin(p.bearing)); }
fn cameraForward()->vec3f {
  return vec3f(sin(p.bearing)*cos(p.tilt),-sin(p.tilt),-cos(p.bearing)*cos(p.tilt));
}
fn eye()->vec3f { return FOCUS-cameraForward()*length(vec2f(16,23))*p.cameraScale; }
fn project(world:vec3f)->vec4f {
  let rel=world-eye();
  let forward=cameraForward();
  let right=cameraRight();
  let depth=dot(rel,forward);
  let up=cross(right,forward);
  return vec4f(dot(rel,right)*FOCAL/p.aspect,dot(rel,up)*FOCAL,depth-0.1,depth);
}
fn srgbToLinear(srgb:vec3f)->vec3f {
  return select(pow((srgb+0.055)/1.055,vec3f(2.4)),srgb/12.92,srgb<=vec3f(0.04045));
}
fn displaced(q:vec2f)->vec3f {
  return vec3f(q.x,0,q.y)+wave(q).xyz*shoreDamp(q);
}
@vertex fn water(@location(0) vertex:vec3f)->Varyings {
  let footprint=vec2f(max(1.0,p.aspect/2.5),1)*p.cameraScale;
  let local=(vertex.xz-FOCUS.xz)*footprint;
  let right=cameraRight().xz;
  let q=FOCUS.xz+right*local.x+vec2f(-right.y,right.x)*local.y;
  let world=displaced(q);
  return Varyings(project(world),world,vec3f(q.x,0,q.y),vec2f(0));
}
// Blended normals and persistent crest foam across all cascades (anisotropically mip-filtered).
fn surfaceDetail(q:vec2f)->vec4f {
  var normal=vec3f(0,1,0);
  var foam=0.0;
  for(var band=0u;band<BANDS;band++){
    let uv=q/p.lengths[band]+0.5/f32(N);
    let s=textureSample(detailMaps,detailSampler,uv,band);
    let n=normalize(s.xyz);
    normal+=vec3f(n.x,n.y-1.0,n.z);
    foam=max(foam,s.w);
  }
  let damp=shoreDamp(q);
  return vec4f(normalize(mix(vec3f(0,1,0),normalize(normal),damp)),foam*damp);
}
// Signed distance to the barge's raked waterline footprint in world XZ.
fn bargeDistance(xz:vec2f)->f32 {
  let rel=xz-BARGE_POS;
  let loc=vec2f(dot(rel,bargeRight()),dot(rel,bargeForward()));
  let d=abs(loc)-vec2f(2.38,4.72);
  return length(max(d,vec2f(0)))+min(max(d.x,d.y),0.0);
}
// Dual-scale pre-baked procedural bubble texture combined with crest, shore, and hull masks.
fn compositeFoam(q:vec2f,worldXZ:vec2f,crest:f32,waterDepth:f32)->f32 {
  let drift=p.wind*p.time*0.035;
  let macroWeb=textureSample(foamTex,detailSampler,q/22.0-drift).r;
  let fineUV=vec2f(q.x*0.866-q.y*0.5,q.x*0.5+q.y*0.866)/7.5-drift*1.6;
  let fineBubbles=textureSample(foamTex,detailSampler,fineUV).g;
  let pattern=clamp(macroWeb*0.56+fineBubbles*0.56,0.0,1.0);
  // Breaking-crest whitecaps and lacy downwind trails.
  let crestRaw=smoothstep(0.11,0.56,crest);
  let crestFoam=crestRaw*smoothstep(0.15,0.62,pattern+crestRaw*0.48);
  // Lapping shoreline foam where shallow water meets the island beach.
  var shoreFoam=0.0;
  if(p.island>0.5){
    let surf=0.76+0.24*sin(waterDepth*5.5-p.time*2.6+macroWeb*3.2);
    let band=smoothstep(1.9,0.05,waterDepth)*surf;
    shoreFoam=band*smoothstep(0.16,0.62,pattern+band*0.52);
  }
  // Organic churning foam collar hugging the barge waterline.
  var hullFoam=0.0;
  if(p.barge>0.5){
    let bd=bargeDistance(worldXZ)+(macroWeb-0.5)*0.75;
    let ring=smoothstep(1.85,0.0,max(bd,0.0));
    hullFoam=ring*smoothstep(0.20,0.66,pattern+ring*0.42)*0.88;
  }
  return clamp(max(crestFoam,max(shoreFoam,hullFoam)),0.0,1.0)*p.foam;
}
// Unlit ocean surface shading; isolated cleanly so /directed-lighting/ can replace it.
fn shadeOcean(world:vec3f,normal:vec3f,whitecaps:f32,waterDepth:f32)->vec3f {
  let grazing=pow(1.0-clamp(dot(normal,normalize(eye()-world)),0.0,1.0),2.2);
  let steepness=clamp(1.0-normal.y,0.0,1.0);
  let deep=srgbToLinear(vec3f(16,58,67)/255.0);
  let turquoise=srgbToLinear(vec3f(26,158,150)/255.0);
  let sand=srgbToLinear(vec3f(196,178,136)/255.0);
  let sheen=srgbToLinear(vec3f(134,189,184)/255.0);
  let foam=srgbToLinear(vec3f(226,238,232)/255.0);
  // Beer-Lambert shallow absorption: clear sand -> coastal turquoise -> deep ocean teal.
  let shallow=exp(-vec3f(0.45,0.16,0.12)*waterDepth)*smoothstep(18.0,0.0,waterDepth);
  let bodyColor=mix(deep,turquoise,clamp(shallow.g*1.05,0.0,1.0));
  let baseColor=mix(bodyColor,sand*shallow,clamp(shallow.r*0.88,0.0,1.0));
  let sheenWeight=mix(0.32,1.0,smoothstep(0.0,2.6,waterDepth));
  let tint=clamp((grazing+0.75*steepness)*sheenWeight,0.0,1.0);
  return mix(mix(baseColor,sheen,tint),foam,whitecaps);
}
@fragment fn seaColor(in:Varyings)->@location(0) vec4f {
  let detail=surfaceDetail(in.local.xz);
  let bed=seafloorHeight(in.world.xz);
  let waterDepth=max(0.0,in.world.y-bed);
  let whitecaps=compositeFoam(in.local.xz,in.world.xz,detail.w,waterDepth);
  return vec4f(shadeOcean(in.world,detail.xyz,whitecaps,waterDepth),1);
}
// Coastal island and submerged sandy shoal mesh.
@vertex fn islandMesh(@location(0) world:vec3f)->Varyings {
  return Varyings(project(world),world,world,vec2f(0));
}
@fragment fn islandColor(in:Varyings)->@location(0) vec4f {
  let eps=0.4;
  let hx=seafloorHeight(in.world.xz+vec2f(eps,0))-seafloorHeight(in.world.xz-vec2f(eps,0));
  let hz=seafloorHeight(in.world.xz+vec2f(0,eps))-seafloorHeight(in.world.xz-vec2f(0,eps));
  let n=normalize(vec3f(-hx,2.0*eps,-hz));
  let grain=textureSample(foamTex,detailSampler,in.world.xz/10.0).b;
  let wetSand=srgbToLinear(vec3f(112,98,74)/255.0);
  let drySand=srgbToLinear(vec3f(184,167,132)/255.0);
  let rock=srgbToLinear(vec3f(82,86,84)/255.0);
  let moss=srgbToLinear(vec3f(68,92,66)/255.0);
  var col=mix(wetSand,drySand,smoothstep(0.15,1.15,in.world.y));
  col=mix(col,rock,smoothstep(1.3,2.8,in.world.y+grain*0.5));
  col=mix(col,moss,smoothstep(2.6,4.2,in.world.y)*smoothstep(0.75,0.95,n.y));
  let shade=0.72+0.28*clamp(n.y*0.75+n.x*0.25-n.z*0.2,0.0,1.0);
  return vec4f(col*(shade*(0.92+0.16*grain)),1);
}
@vertex fn floatMesh(@location(0) local:vec3f)->Varyings {
  let state=body[0].xyz;
  let side=normalize(vec3f(1,state.y,0));
  let up=normalize(vec3f(-state.y,1,-state.z));
  let forward=cross(side,up);
  let world=vec3f(2,state.x,-1)+side*local.x+up*local.y+forward*local.z;
  return Varyings(project(world),world,local,vec2f(0));
}
@fragment fn floatColor(in:Varyings)->@location(0) vec4f {
  var color=vec3f(0.96,0.31,0.105);
  if(in.local.y<0.04){color=vec3f(0.16,0.19,0.17);}
  if(in.local.y>0.7 && in.local.y<1.12){color=vec3f(0.96,0.89,0.7);}
  return vec4f(srgbToLinear(color*(0.83+0.13*in.local.x)),1);
}
// Floating steel cargo barge driven by 6-probe heave/pitch/roll.
@vertex fn bargeMesh(@location(0) local:vec3f)->Varyings {
  let state=body[2].xyz;
  let fwd2=bargeForward(); let rgt2=bargeRight();
  let right=normalize(vec3f(rgt2.x,state.z,rgt2.y));
  let forward=normalize(vec3f(fwd2.x,state.y,fwd2.y));
  let up=normalize(cross(forward,right));
  let orthoRight=cross(up,forward);
  let world=vec3f(BARGE_POS.x,state.x,BARGE_POS.y)+orthoRight*local.x+up*local.y+forward*local.z;
  return Varyings(project(world),world,local,vec2f(0));
}
@fragment fn bargeColor(in:Varyings)->@location(0) vec4f {
  var col=vec3f(0.24,0.28,0.31); // steel hull sides
  if(in.local.y<0.12){col=vec3f(0.46,0.16,0.12);} // anti-fouling red-oxide waterline
  else if(in.local.y>1.03 && abs(in.local.x)<1.82 && abs(in.local.z)<3.82){col=vec3f(0.32,0.35,0.36);} // deck
  else if(in.local.y>1.72){col=vec3f(0.76,0.78,0.75);} // stern winch cabin
  else if(in.local.y>1.05){col=vec3f(0.38,0.41,0.42);} // coaming & bollards
  let shade=0.76+0.18*clamp(in.local.y*0.45,0.0,1.0)+0.08*clamp(in.local.x/2.4,-1.0,1.0);
  return vec4f(srgbToLinear(col*shade),1);
}
// Camera-facing instanced splash & spray plumes launched by barge hull impacts.
@vertex fn splashMesh(@location(0) corner:vec3f,@builtin(instance_index) id:u32)->Varyings {
  let p0=particles[2u*id]; let p1=particles[2u*id+1u];
  let life=p1.w;
  if(life<=0.0 || p0.w>=life){
    return Varyings(vec4f(2,2,2,1),vec3f(0),vec3f(0),vec2f(0));
  }
  let t=clamp(p0.w/life,0.0,1.0);
  let size=mix(0.42,1.65,pow(t,0.65));
  let forward=cameraForward();
  let right=cameraRight();
  let up=cross(right,forward);
  let world=p0.xyz+(right*corner.x+up*corner.y)*size;
  return Varyings(project(world),world,vec3f(corner.xy+0.5,f32(id)),vec2f(t,life));
}
@fragment fn splashColor(in:Varyings)->@location(0) vec4f {
  let uv=in.local.xy;
  let r=length(uv-0.5)*2.0;
  let t=in.extra.x;
  let offset=vec2f(fract(in.local.z*0.37),fract(in.local.z*0.73));
  let noise=textureSample(foamTex,detailSampler,uv*0.75+offset);
  let spray=smoothstep(1.0,0.18,r)*(0.42+0.78*noise.g)*(0.55+0.45*noise.b);
  let envelope=smoothstep(0.0,0.12,t)*(1.0-smoothstep(0.38,1.0,t));
  let alpha=clamp(spray*envelope*0.85,0.0,0.92);
  if(alpha<0.02){discard;}
  let col=srgbToLinear(vec3f(232,243,239)/255.0);
  return vec4f(col,alpha);
}`;
