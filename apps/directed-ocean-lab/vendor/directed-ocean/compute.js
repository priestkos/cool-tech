// One frequency block per cascade, with row-major, unshifted frequency indices.
const OceanCompute = (() => {
  const n = OceanSpectrum.size;
  const bands = OceanSpectrum.lengths.length;
  const splashCount = 512;
  const common = `
const N = ${n}u;
const BANDS = ${bands}u;
const AREA = N*N;
const MASK = N-1u;
const TAU = 6.28318530718;
const CHOP = 1.35;
const ISLAND_POS = vec2f(-16.0, -24.0);
const BARGE_POS = vec2f(7.5, -8.5);
const BARGE_YAW = 0.62;
struct Params {
  time:f32, dt:f32, aspect:f32, cameraScale:f32,
  bearing:f32, tilt:f32, wind:vec2f,
  lengths:vec4f,
  foam:f32, island:f32, barge:f32, pad0:f32,
}
@group(0) @binding(0) var<uniform> p:Params;
fn idx(x:u32,z:u32,band:u32)->u32 { return band*AREA+(z&MASK)*N+(x&MASK); }
fn mul(a:vec2f,b:vec2f)->vec2f { return vec2f(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x); }
// Shared coastal bathymetry matching OceanMeshes.seafloorHeight.
fn seafloorHeight(xz:vec2f)->f32 {
  if(p.island<0.5){return -24.0;}
  let d=xz-ISLAND_POS;
  let rShelf=length(vec2f(d.x*0.78+d.y*0.22,d.y*0.92-d.x*0.16));
  let rMain=length(vec2f((d.x+1.4)*1.05+d.y*0.35,(d.y-0.8)*1.15-d.x*0.22));
  let rSpur=length(vec2f((d.x-6.8)*1.15,(d.y+3.6)*1.35));
  let rReef=length(vec2f((d.x+7.5)*0.95,(d.y-4.5)*1.05));
  let crags=0.65*sin(d.x*0.42+d.y*0.27)*cos(d.y*0.38-d.x*0.31)
    +0.32*sin(d.x*0.95-d.y*0.72)+0.18*cos(d.x*1.5+d.y*1.3);
  let shelf=22.8*exp(-(rShelf*rShelf)/560.0)+5.2*exp(-(rReef*rReef)/140.0);
  let rocks=5.4*exp(-(rMain*rMain)/62.0)+2.8*exp(-(rSpur*rSpur)/36.0);
  return -24.0+shelf+rocks+crags*exp(-(rShelf*rShelf)/260.0);
}
// Attenuate wave motion smoothly in very shallow water near the shoreline.
fn shoreDamp(xz:vec2f)->f32 {
  let depth=max(0.0,-seafloorHeight(xz));
  return mix(0.14,1.0,smoothstep(0.0,4.5,depth));
}
fn bargeForward()->vec2f { return vec2f(sin(BARGE_YAW),cos(BARGE_YAW)); }
fn bargeRight()->vec2f { return vec2f(cos(BARGE_YAW),-sin(BARGE_YAW)); }
`;
  const evolve = common + `
@group(0) @binding(1) var<storage,read> desired:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> modes:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> waves:array<vec4f>;
@compute @workgroup_size(64) fn evolve(@builtin(global_invocation_id) gid:vec3u) {
  let i=gid.x;
  let cell=vec2u(i%N,(i/N)%N);
  let signed=vec2f(vec2i(cell)-select(vec2i(0),vec2i(i32(N)),cell>=vec2u(N/2u)));
  let k=signed*TAU/p.lengths[i/AREA];
  let km=length(k);
  let omega=sqrt(9.81*km);
  let response=clamp(8.0/max(omega,0.01),0.45,14.0);
  let a=mix(modes[i],desired[i],1.0-exp(-p.dt/response));
  modes[i]=a;
  // Subtle standing-wave fraction adds counter-propagating chop while preserving real spatial output.
  let phase=vec2f(cos(omega*p.time),-sin(omega*p.time)*0.94);
  let h=mul(a.xy,phase)+mul(a.zw,phase)*vec2f(1,-1);
  let unit=k/max(km,0.00001);
  let plusI=vec2f(-h.y,h.x);
  waves[i]=vec4f(h,plusI*unit.x-h*unit.y);
}`;
  function fft(vertical) {
    return common + `
@group(0) @binding(1) var<storage,read> source:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> dest:array<vec4f>;
var<workgroup> line:array<vec4f,${n}>;
fn address(j:u32,row:u32,band:u32)->u32 {return ${vertical ? 'idx(row,j,band)' : 'idx(j,row,band)'};}
@compute @workgroup_size(${n/2}) fn transform(@builtin(local_invocation_index) lane:u32,@builtin(workgroup_id) group:vec3u) {
  let row=group.x; let band=group.y;
  let a=lane; let b=lane+N/2u;
  line[reverseBits(a)>>${32-Math.log2(n)}u]=source[address(a,row,band)];
  line[reverseBits(b)>>${32-Math.log2(n)}u]=source[address(b,row,band)];
  workgroupBarrier();
  for(var half=1u;half<N;half*=2u){
    let j=lane%half;
    let lo=(lane/half)*half*2u+j;
    let hi=lo+half;
    let angle=TAU*f32(j)/f32(half*2u);
    let twiddle=vec2f(cos(angle),sin(angle));
    let even=line[lo]; let odd=line[hi];
    let rotated=vec4f(mul(odd.xy,twiddle),mul(odd.zw,twiddle));
    line[lo]=even+rotated; line[hi]=even-rotated;
    workgroupBarrier();
  }
  dest[address(a,row,band)]=line[a]; dest[address(b,row,band)]=line[b];
}`;
  }
  // Per texel: displacement, surface normal, Jacobian crest compression, and downwind-advected foam trail.
  const surface = common + `
@group(0) @binding(1) var<storage,read> spatial:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> field:array<vec4f>;
@group(0) @binding(3) var detail:texture_storage_2d_array<rgba16float,write>;
@group(0) @binding(4) var<storage,read> foamIn:array<f32>;
@group(0) @binding(5) var<storage,read_write> foamOut:array<f32>;
fn sampleFoam(pos:vec2f,band:u32)->f32 {
  let wrapped=pos-floor(pos/f32(N))*f32(N);
  let c=vec2u(floor(wrapped)); let f=fract(wrapped);
  let a=mix(foamIn[idx(c.x,c.y,band)],foamIn[idx(c.x+1u,c.y,band)],f.x);
  let b=mix(foamIn[idx(c.x,c.y+1u,band)],foamIn[idx(c.x+1u,c.y+1u,band)],f.x);
  return mix(a,b,f.y);
}
@compute @workgroup_size(64) fn surface(@builtin(global_invocation_id) gid:vec3u) {
  let i=gid.x; let band=i/AREA; let x=i%N; let z=(i/N)%N;
  let derivative=0.5*f32(N)/p.lengths[band];
  let gain=vec3f(CHOP,1,CHOP)*derivative;
  let ex=(spatial[idx(x+1u,z,band)].zxw-spatial[idx(x-1u,z,band)].zxw)*gain;
  let ez=(spatial[idx(x,z+1u,band)].zxw-spatial[idx(x,z-1u,band)].zxw)*gain;
  let tangentX=vec3f(1,0,0)+ex;
  let tangentZ=vec3f(0,0,1)+ez;
  let normal=normalize(cross(tangentZ,tangentX));
  let mean=0.5*(tangentX.x+tangentZ.z);
  let gap=0.5*(tangentX.x-tangentZ.z);
  let squeeze=mean-sqrt(max(gap*gap+tangentZ.x*tangentX.z,0.0));
  let downwind=smoothstep(0.0,0.2,dot(normal.xz,p.wind));
  let crest=clamp(1.0-squeeze,0.0,1.0)*downwind;
  // Advect previous foam gently downwind and decay over ~1.9 s for natural crest trails.
  let shift=-p.wind*1.35*p.dt*f32(N)/p.lengths[band];
  let prev=sampleFoam(vec2f(f32(x),f32(z))+shift,band);
  let foam=max(crest,prev*exp(-p.dt/1.9));
  foamOut[i]=foam;
  let v=spatial[i];
  field[i]=vec4f(v.z*CHOP,v.x,v.w*CHOP,foam);
  textureStore(detail,vec2u(x,z),band,vec4f(normal,foam));
}`;
  const downsample = `
@group(0) @binding(0) var finer:texture_2d_array<f32>;
@group(0) @binding(1) var coarser:texture_storage_2d_array<rgba16float,write>;
@compute @workgroup_size(8,8) fn downsample(@builtin(global_invocation_id) gid:vec3u) {
  if(any(gid.xy>=textureDimensions(coarser))){return;}
  let a=2u*gid.xy; let band=gid.z;
  let avg=0.25*(textureLoad(finer,a,band,0)+textureLoad(finer,a+vec2u(1,0),band,0)
    +textureLoad(finer,a+vec2u(0,1),band,0)+textureLoad(finer,a+vec2u(1,1),band,0));
  let n=select(vec3f(0,1,0),normalize(avg.xyz),dot(avg.xyz,avg.xyz)>1e-6);
  textureStore(coarser,gid.xy,band,vec4f(n,avg.w));
}`;
  const sample = `
fn bandSample(point:vec2f,band:u32)->vec4f {
  let uv=fract(point/p.lengths[band])*f32(N);
  let cell=vec2u(floor(uv)); let f=fract(uv);
  let a=mix(field[idx(cell.x,cell.y,band)],field[idx(cell.x+1u,cell.y,band)],f.x);
  let b=mix(field[idx(cell.x,cell.y+1u,band)],field[idx(cell.x+1u,cell.y+1u,band)],f.x);
  return mix(a,b,f.y);
}
fn wave(point:vec2f)->vec4f {
  var sum=vec4f(0);
  for(var band=0u;band<BANDS;band++){
    let s=bandSample(point,band);
    sum=vec4f(sum.xyz+s.xyz,max(sum.w,s.w));
  }
  return sum;
}
fn elevation(world:vec2f)->f32 {
  var q=world;
  for(var i=0u;i<4u;i++){q=world-wave(q).xz;}
  return wave(q).y;
}`;
  // Integrates both the moored buoy (body[0..1]) and the floating steel barge (body[2..3]).
  const buoy = common + `
@group(0) @binding(1) var<storage,read> field:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> body:array<vec4f>;
` + sample + `
@compute @workgroup_size(1) fn buoyancy(){
  // Buoy: four probes around (2, -1). State: heave, slopeX, slopeZ.
  let c=vec2f(2,-1); let arm=0.95;
  let west=elevation(c-vec2f(arm,0)); let east=elevation(c+vec2f(arm,0));
  let north=elevation(c-vec2f(0,arm)); let south=elevation(c+vec2f(0,arm));
  let goal=vec3f((west+east+north+south)*0.25,(east-west)/(2*arm),(south-north)/(2*arm));
  var pos=body[0].xyz; var vel=body[1].xyz;
  for(var j=0;j<4;j++){
    let dt=p.dt*0.25;
    vel+=((goal-pos)*40.0-vel*9.0)*dt; pos+=vel*dt;
  }
  body[0]=vec4f(pos,0); body[1]=vec4f(vel,0);

  // Barge: six hull probes in oriented local frame (width 4.8 m, length 11 m).
  // State: heave, pitch (slope along forward +Z), roll (slope along right +X).
  let fwd=bargeForward(); let rgt=bargeRight();
  let hw=2.1; let hl=4.4;
  let hBL=elevation(BARGE_POS-rgt*hw+fwd*hl); let hBR=elevation(BARGE_POS+rgt*hw+fwd*hl);
  let hML=elevation(BARGE_POS-rgt*hw);        let hMR=elevation(BARGE_POS+rgt*hw);
  let hSL=elevation(BARGE_POS-rgt*hw-fwd*hl); let hSR=elevation(BARGE_POS+rgt*hw-fwd*hl);
  let bHeave=(hBL+hBR+hML+hMR+hSL+hSR)/6.0;
  let bPitch=((hBL+hBR)-(hSL+hSR))/(4.0*hl);
  let bRoll=((hBR+hMR+hSR)-(hBL+hML+hSL))/(6.0*hw);
  let bGoal=vec3f(bHeave,clamp(bPitch,-0.32,0.32),clamp(bRoll,-0.36,0.36));
  var bPos=body[2].xyz; var bVel=body[3].xyz;
  for(var j=0;j<4;j++){
    let dt=p.dt*0.25;
    bVel+=((bGoal-bPos)*vec3f(14.0,11.0,13.0)-bVel*vec3f(4.8,4.6,5.0))*dt;
    bPos+=bVel*dt;
  }
  body[2]=vec4f(bPos,0); body[3]=vec4f(bVel,0);
}`;
  // 16 waterline impact probes around the barge hull -> 512 ballistic spray/splash particles.
  const hullProbes = common + `
@group(0) @binding(1) var<storage,read> field:array<vec4f>;
@group(0) @binding(2) var<storage,read> body:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> emitters:array<vec4f>;
` + sample + `
fn probeDef(idx:u32)->vec4f {
  // xy = local (x, z) along hull waterline, zw = outward hull normal in local XZ.
  switch(idx){
    case 0u:  { return vec4f(-1.8, 5.2, -0.35, 0.94); }
    case 1u:  { return vec4f( 0.0, 5.4,  0.00, 1.00); }
    case 2u:  { return vec4f( 1.8, 5.2,  0.35, 0.94); }
    case 3u:  { return vec4f(-2.45, 3.6, -1.0, 0.0); }
    case 4u:  { return vec4f(-2.45, 1.8, -1.0, 0.0); }
    case 5u:  { return vec4f(-2.45, 0.0, -1.0, 0.0); }
    case 6u:  { return vec4f(-2.45,-1.8, -1.0, 0.0); }
    case 7u:  { return vec4f(-2.45,-3.6, -1.0, 0.0); }
    case 8u:  { return vec4f( 2.45, 3.6,  1.0, 0.0); }
    case 9u:  { return vec4f( 2.45, 1.8,  1.0, 0.0); }
    case 10u: { return vec4f( 2.45, 0.0,  1.0, 0.0); }
    case 11u: { return vec4f( 2.45,-1.8,  1.0, 0.0); }
    case 12u: { return vec4f( 2.45,-3.6,  1.0, 0.0); }
    case 13u: { return vec4f(-1.6,-5.2, -0.3,-0.95); }
    case 14u: { return vec4f( 0.0,-5.4,  0.0,-1.00); }
    default:  { return vec4f( 1.6,-5.2,  0.3,-0.95); }
  }
}
@compute @workgroup_size(16) fn hullProbes(@builtin(global_invocation_id) gid:vec3u) {
  let e=gid.x;
  let def=probeDef(e);
  let fwd=bargeForward(); let rgt=bargeRight();
  let worldXZ=BARGE_POS+rgt*def.x+fwd*def.y;
  let outXZ=normalize(rgt*def.z+fwd*def.w);
  let bPos=body[2].xyz; let bVel=body[3].xyz;
  let hullY=bPos.x+bPos.y*def.y+bPos.z*def.x;
  let hullVy=bVel.x+bVel.y*def.y+bVel.z*def.x;
  let eta=elevation(worldXZ);
  let prevEta=emitters[2u*e+1u].y;
  var impact=0.0;
  if(p.dt>0.0001 && p.barge>0.5){
    let waterVy=(eta-prevEta)/p.dt;
    let relV=waterVy-hullVy;
    let wet=smoothstep(-0.45,0.20,eta-hullY);
    // Wave slamming upward against the hull (or hull plunging into a crest) triggers spray.
    impact=clamp((relV-0.42)*0.75,0.0,2.5)*wet;
  }
  emitters[2u*e]=vec4f(worldXZ.x,max(eta,hullY)+0.12,worldXZ.y,impact);
  emitters[2u*e+1u]=vec4f(outXZ.x,eta,outXZ.y,0.0);
}`;
  const updateSplashes = common + `
@group(0) @binding(1) var<storage,read> emitters:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> particles:array<vec4f>;
fn hash1(n:f32)->f32 { return fract(sin(n)*43758.5453123); }
@compute @workgroup_size(64) fn updateSplashes(@builtin(global_invocation_id) gid:vec3u) {
  let i=gid.x;
  var p0=particles[2u*i];
  var p1=particles[2u*i+1u];
  if(p0.w<p1.w && p1.w>0.0){
    var vel=p1.xyz;
    vel+=(vec3f(p.wind.x*2.4,-9.81,p.wind.y*2.4)-vel*0.55)*p.dt;
    let pos=p0.xyz+vel*p.dt;
    var age=p0.w+p.dt;
    if(pos.y<-1.2){age=p1.w;}
    particles[2u*i]=vec4f(pos,age);
    particles[2u*i+1u]=vec4f(vel,p1.w);
    return;
  }
  if(p.barge<0.5 || p.dt<=0.0001){return;}
  let e=i%16u;
  let em=emitters[2u*e];
  let en=emitters[2u*e+1u];
  let seed=f32(i)*17.31+floor(p.time*60.0)*1.37;
  let r0=hash1(seed);
  if(em.w>0.06 && r0<em.w*0.24){
    let r1=hash1(seed+19.1); let r2=hash1(seed+47.3);
    let r3=hash1(seed+83.7); let r4=hash1(seed+127.9);
    let tang=vec2f(-en.z,en.x);
    let jitter=tang*(r1-0.5)*1.6+vec2f(en.x,en.z)*r2*0.35;
    let spawnPos=em.xyz+vec3f(jitter.x,r3*0.25,jitter.y);
    let boost=0.65+0.55*em.w;
    let outSpeed=(1.1+2.5*r2)*boost;
    let upSpeed=(2.4+3.6*r3)*boost;
    let spawnVel=vec3f(en.x*outSpeed+tang.x*(r4-0.5)*1.4+p.wind.x*1.2,
      upSpeed,en.z*outSpeed+tang.y*(r4-0.5)*1.4+p.wind.y*1.2);
    let life=0.55+0.72*r4;
    particles[2u*i]=vec4f(spawnPos,0.0);
    particles[2u*i+1u]=vec4f(spawnVel,life);
  }
}`;
  return {common,evolve,rows:fft(false),columns:fft(true),surface,downsample,sample,buoy,hullProbes,updateSplashes,splashCount};
})();
