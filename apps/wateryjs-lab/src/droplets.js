import { DataTexture, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NearestFilter, NormalBlending,
  PlaneGeometry, RedFormat, RepeatWrapping, ShaderMaterial, Vector4 } from 'three'
import { gridProgram, table } from './sheet-grid.js'
import { headSource, plungeNoise } from './plunge-kernels.js'
import { lit } from './offshore/dialect.js'

// Single drops in the air around a fall, as many as a picture can hold when
// time stands still. Every drop is a closed-form flight: its number and the
// running cycle pick a place on the sheet or on the landing line, the launch
// there follows from the same streamline the sheet is drawn with. Nothing is
// simulated or stored, so a constant clock holds every drop in its place
// while the camera moves between them. Metres, seconds, Y up.
export const dropInputs = {
  drClock: 'vec4', drView0: 'vec4', drView1: 'vec4', drView2: 'vec4', drLens: 'vec4', drSize: 'vec4',
  drClip: 'vec4', drSun: 'vec4', drLight: 'vec4', drSky: 'vec4', drDeep: 'vec4'
}
const family = 32, arms = 12, dusty = 6

function program({ level, stage, flow, columns, seed }) {
  // clock = (t, level(t), head(t) of a custom hydrograph, freeze)
  const head = flow ? headSource(stage, flow) : ''
  const at = flow ? 'plungeHead(time)' : 'clock.z'
  const helpers = plungeNoise + head + `
fn dropHash(i:f32,k:f32,salt:u32)->vec4f{
  var v:u32=u32(i)*747796405u+u32(k+65536.)*277803737u+salt*1640531527u+${seed >>> 0}u;
  v=((v>>((v>>28u)+4u))^v)*277803737u;
  v=(v>>22u)^v;
  let a:u32=v*1664525u+1013904223u;
  let b:u32=(a^(a>>15u))*2246822519u;
  let c:u32=(b^(b>>13u))*3266489917u;
  let d:u32=(c^(c>>16u))*668265263u;
  return vec4f(f32(a>>8u),f32(b>>8u),f32(c>>8u),f32(d>>8u))*${lit(1 / 16777216, 9)};
}
// Launch at the lip. x,y,z of the velocity and the head over the sill.
fn dropRelease(x:f32,a:vec4f,b:vec4f,time:f32,clock:vec4f,grain: texture_2d<f32>)->vec4f{
  let na:f32=plungeNoise(vec2f(2.3*x+.24*time,1.78*time+4.2),grain);
  let nb:f32=plungeNoise(vec2f(x*6.41-.56*time,3.3*time-2.),grain);
  let nc:f32=plungeNoise(vec2f(14.86*x+.8*time,6.17*time),grain);
  let room:f32=${at}+.029*na+.014*nb+.005*nc-max(a.z,clock.y);
  let depth:f32=.71*max(.0,room);
  let u:f32=sqrt(9.81*depth)*1.28;
  return vec4f((b.x+.061*na+.024*nb)*smoothstep(.0,.085,depth),-.145-.122*u,max(.48,u*(1.+b.y+.075*nb+.04*nc)),room+.0001*(.45*na+.37*nb+.18*nc));
}`
  const vertex = `
fn dropPlace(corner:vec2f,id:f32,clock:vec4f,view0:vec4f,view1:vec4f,view2:vec4f,lens:vec4f,size:vec4f,clip:vec4f,lips: texture_2d<f32>,grain: texture_2d<f32>)->mat4x4f{
  let gone:mat4x4f=mat4x4f(vec4f(.0,.0,2.,1.),vec4f(.0),vec4f(.0),vec4f(.0));
  // ${family} drops share a string and ${arms} strings a burst: water leaves in torn
  // threads and crowns, with empty air between them, never as a cloud.
  let clan:f32=floor(id/${family}.);
  let burst:f32=floor(clan/${arms}.);
  let limb:f32=clan-burst*${arms}.;
  let own:vec4f=dropHash(id,.0,7u);
  let pace:vec4f=dropHash(burst,.0,3u);
  let slot:f32=.8+.5*pace.x;
  let cycle:f32=clock.x/slot+pace.y;
  let turn:f32=floor(cycle);
  let pick:vec4f=dropHash(burst,turn,1u);
  let aim:vec4f=dropHash(burst,turn,2u);
  let arm:vec4f=dropHash(clan,turn,4u);
  let free:vec4f=dropHash(id,turn,5u);
  // Half of a burst is fine dust.
  let dust:f32=step(${arms - dusty}.-.5,limb);
  // Now and then a lump is thrown far out.
  let far:f32=step(pace.z,.045)*(1.-dust);
  let power:f32=aim.z*aim.z;
  let rank:f32=(id-clan*${family}.)/${family}.;
  // A string is drawn out over a moment, so it hangs along its own arc.
  let span0:f32=.015+.2*arm.w*arm.w*arm.w;
  let age:f32=(cycle-turn)*slot-mix((rank+.06*(own.x-.5))*span0,.16*own.x,dust);
  if(age<=.0){return gone;}
  let born:f32=clock.x-age;
  let col:f32=pick.x*${lit(columns - 1)}+mix((arm.x-.5)*1.6,(own.y+free.y-1.)*13.,dust);
  let i:i32=i32(clamp(col,.0,${lit(columns - 1)}));
  let a:vec4f=LOAD(lips,i,0);
  let b:vec4f=LOAD(lips,i,1);
  let ice:vec4f=LOAD(lips,i,2);
  let span:f32=sqrt(2.*max(.01,${lit(stage)}-clock.y)/9.81);
  let low:f32=max(far*step(.3,pick.y),step(pick.y,.58));
  // Leave the sheet near the lip, or the pool where it lands.
  let part:f32=mix(.02+.5*pick.z*pick.z,1.,low);
  let ride:f32=part*span;
  let exit:vec4f=dropRelease(a.x,a,b,born-ride,clock,grain);
  if(exit.w<.012){return gone;}
  let churn:f32=plungeNoise(vec2f(2.3*a.x+.24*(born-ride),1.78*(born-ride)+4.2),grain);
  if(clock.w>.0&&clock.w>mix(mix(ice.x,ice.y,min(1.,2.*part)),ice.z,clamp(2.*part-1.,.0,1.))-.02){return gone;}
  // Full, torn strands throw most of it. A clear sheet keeps its drops.
  let force:f32=sqrt(clamp(exit.w*4.6,.0,1.))*(.45+.55*smoothstep(-.34,.3,churn));
  if(aim.w>.3+.7*force){return gone;}
  let lip:f32=max(a.z,clock.y)+.71*exit.w;
  var at:vec3f=vec3f(a.x+ride*exit.x,lip+ride*(exit.y-4.905*ride),a.y+ride*exit.z);
  var speed:vec3f=vec3f(exit.x,exit.y-9.81*ride,exit.z);
  let whip:f32=1.-.16*rank*arm.y;
  if(low>.5){
    at.y=clock.y;
    at.z=at.z+.05+.12*aim.x;
    // A crown: the strings stand around the hit, open towards the pool.
    let angle:f32=3.1416*(limb+arm.x)/${arms - dusty}.-.1;
    let rise:f32=(.75+2.5*power+1.1*far)*(.55+.45*force)*(.7+.5*arm.z);
    let flung:f32=(.35+.85*aim.y+1.7*far)*(.5+.42*rise)*(.65+.6*arm.y);
    speed=vec3f(cos(angle)*flung*(1.-.55*far)+.3*exit.x,rise,(.18+.95*sin(angle))*flung*.8)*whip;
  }else{
    let push:f32=(.25+1.5*power)*(.5+.5*force);
    speed=speed*vec3f(1.,.8,.95)+vec3f((aim.x-.5)*1.3+(arm.x-.5)*.8,.25+1.5*aim.y*(.4+.6*arm.z),.55+.8*arm.y)*push*whip;
  }
  // A thread thins and tears at some places long before others. What is left
  // of it draws together into a few beads with odd gaps between them.
  let place:vec2f=vec2f(2.6*rank+37.*arm.x,11.*arm.y+.37*turn);
  let weak:f32=plungeNoise(place*1.9,grain);
  let torn:f32=smoothstep(.02,.15,age*(1.+1.5*weak)-.05*arm.z);
  // It waves as one body. Only loose drops go their own way.
  let wave:vec3f=vec3f(plungeNoise(place,grain),plungeNoise(place+vec2f(5.3,1.7),grain),plungeNoise(place+vec2f(1.9,8.1),grain));
  speed=speed+mix(.34*wave+(free.xyz-vec3f(.5))*.22*torn,(free.xyz-vec3f(.5))*(.5+.7*own.z),dust)*vec3f(1.,.8,1.);
  at=at+(own.yzw-vec3f(.5))*mix(.0005,.05,dust)+speed*age;
  at.y=at.y-4.905*age*age;
  speed.y=speed.y-9.81*age;
  if(at.y<clock.y+.001){return gone;}
  let seen:vec3f=vec3f(dot(view0,vec4f(at,1.)),dot(view1,vec4f(at,1.)),-dot(view2,vec4f(at,1.)));
  if(seen.z<clip.x+.03){return gone;}
  let keep:f32=step(.84,own.z);
  let crumb:f32=step(.5,own.z)*(1.-keep);
  let heft:f32=(.0008+.0015*aim.y*arm.y+.0016*pow(arm.w,9.))*(1.+1.5*far);
  let thread:f32=heft*(.2+.5*clamp(.5+1.1*weak,.0,1.))*(1.-.55*rank);
  let bead:f32=heft*(keep*(.35+.5*own.y+1.1*pow(own.w,6.))+crumb*(.1+.16*own.y));
  var radius:f32=size.x*mix(mix(thread,bead,torn),.00016+.0005*own.w*own.w*own.w,dust)*smoothstep(.0,.02,age);
  radius=min(radius,.06*seen.z);
  // Half the way to the next drop: neighbours of a whole thread touch.
  let link:f32=.75*length(speed)*span0/${family}.;
  let reach:f32=.5*lens.y*size.y/seen.z;
  let px:f32=radius*reach;
  let fade:f32=smoothstep(.07,.2,seen.z)*min(1.,size.z);
  let solid:f32=px*px;
  if(solid*fade<.02){return gone;}
  // Keep at least a soft pixel and trade size for opacity below it.
  let drawn:f32=max(px,.95);
  let screen:vec2f=vec2f(dot(view0.xyz,speed),dot(view1.xyz,speed));
  let rate:f32=length(screen);
  let along:vec2f=mix(vec2f(.0,1.),screen/max(.001,rate),step(.01,rate));
  let stretch:f32=mix(clamp(link*rate/max(.01,length(speed))/max(.00005,radius),1.,7.)*(1.-.5*torn)+.5*torn,1.,dust)+min(.42,.075*rate);
  let pad:f32=(drawn+1.2)/drawn;
  let local:vec2f=corner*pad;
  let shift:vec2f=(vec2f(along.y,-along.x)*local.x+along*(local.y*stretch))*(drawn/reach);
  // Judge the centre: all four corners must leave together.
  let mid:vec2f=seen.xy*lens.xy/seen.z-lens.zw;
  if(abs(mid.x)>1.1||abs(mid.y)>1.1){return gone;}
  let p:vec2f=mid+shift*lens.xy/seen.z;
  return mat4x4f(vec4f(p,.0,1.),vec4f(local,along),vec4f(seen.z,drawn,fade*mix(1.,.62,dust)*min(1.,solid/(drawn*drawn)),radius),vec4f(own.x,px,.5+.5*p));
}`
  const fragment = `
fn dropShade(local:vec4f,body:vec4f,tone:vec4f,wall:f32,world:vec3f,view0:vec4f,view1:vec4f,view2:vec4f,clip:vec4f,sun:vec4f,light:vec4f,sky:vec4f,deep:vec4f)->vec4f{
  let r:f32=length(local.xy);
  let open:f32=clamp((wall-body.x)/max(.003,body.w)+.5,.0,1.);
  let fine:f32=1.-smoothstep(1.15,2.7,tone.y);
  let disc:f32=clamp((1.-r)*body.y+.5,.0,1.);
  let soft:f32=exp(-1.35*r*r)*(1.-smoothstep(1.2,2.1,r));
  let alpha:f32=body.z*open*mix(disc,soft,fine);
  if(alpha<.004){return vec4f(.0);}
  let l:vec3f=vec3f(dot(view0.xyz,sun.xyz),dot(view1.xyz,sun.xyz),dot(view2.xyz,sun.xyz));
  let up:vec3f=vec3f(view0.y,view1.y,view2.y);
  let q:vec2f=local.xy*min(1.,.985/max(.0001,r));
  let side:vec2f=vec2f(local.w,-local.z)*q.x+local.zw*q.y;
  let n:vec3f=vec3f(side,sqrt(max(.0,1.-dot(side,side))));
  // A bead turns the world over: the sky lies in its foot, the dark pool and
  // rock in its crown. The eye reads water from that inversion and the rim.
  let tall:f32=dot(n,up);
  let plain:vec3f=mix(sky.xyz*1.06,deep.xyz,smoothstep(-.62,.22,tall));
  // A large one shows the picture behind it, upside down.
  let lens:vec3f=mix(plain,world*1.1+sky.xyz*.1,.85*smoothstep(3.,8.,tone.y));
  let edge:f32=1.-n.z;
  let rim:f32=smoothstep(.42,.92,edge);
  let ring:f32=smoothstep(.16,.44,edge)*(1.-smoothstep(.5,.78,edge));
  var rgb:vec3f=lens*(1.-.13*ring)+sky.xyz*(.6*rim);
  let bright:f32=pow(max(.0,dot(n,normalize(l+vec3f(.0,.0,1.)))),70.);
  // Light gathered on the far side of the drop from the sun.
  let gap:vec2f=n.xy+l.xy*.62;
  let focus:f32=exp(-15.*dot(gap,gap))*(.35+.65*smoothstep(.4,-.6,l.z));
  rgb=rgb+light.xyz*(1.5*bright+.95*focus);
  // Specks take the tone of the air and only burn against the sun.
  let mean:vec3f=sky.xyz*.42+deep.xyz*.3+light.xyz*(.07+1.1*pow(max(.0,-l.z),3.));
  return vec4f(mix(rgb,mean,fine),alpha*mix(.62+.3*max(rim,min(1.,bright+focus)),.86,fine));
}`
  return { vertex: gridProgram(vertex, helpers), fragment: gridProgram(fragment, '') }
}

const classicVertex = code => `
attribute float dropId;
${Object.entries(dropInputs).map(([k, t]) => `uniform ${t} ${k};`).join('')}
uniform sampler2D drLips,drGrain;
varying vec4 vLocal,vBody,vTone;
${code}
void main(){
  mat4 d=dropPlace(position.xy,dropId,drClock,drView0,drView1,drView2,drLens,drSize,drClip,drLips,drGrain);
  vLocal=d[1];vBody=d[2];vTone=d[3];gl_Position=d[0];
}`
const classicFragment = code => `
varying vec4 vLocal,vBody,vTone;
${Object.entries(dropInputs).map(([k, t]) => `uniform ${t} ${k};`).join('')}
uniform highp sampler2D drDepth,drSurface,drScene;
uniform float drAspect;
float drLinear(float d){d=drClip.z>.5?1.-d:d;return drClip.x/((1.-d)+d*(drClip.x/drClip.y));}
${code}
void main(){
  vec2 at=vTone.zw;
  float wall=min(drLinear(textureLod(drDepth,at,0.).x),drLinear(textureLod(drSurface,at,0.).x));
  vec2 turned=vec2(vLocal.w,-vLocal.z)*vLocal.x+vLocal.zw*vLocal.y;
  vec3 world=min(textureLod(drScene,clamp(at-turned*(.12+.2*dot(turned,turned))*vec2(1.,drAspect),.005,.995),0.).rgb,vec3(6.));
  gl_FragColor=dropShade(vLocal,vBody,vTone,wall,world,drView0,drView1,drView2,drClip,drSun,drLight,drSky,drDeep);
  if(gl_FragColor.a<.004)discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

async function gpuMaterial(code, refs) {
  const [{ NodeMaterial }, { attribute, positionGeometry, texture, vec2, uniform, varying, vec4, wgslFn }] =
    await Promise.all([import('three/webgpu'), import('three/tsl')])
  const cells = {}, U = k => cells[k] ??= uniform(refs[k].value, 'vec4')
  const depth = ['drDepth', 'drSurface'].map(k => {
    const node = texture(refs[k].value)
    // Both may start as one texture and diverge later.
    node.getUniformHash = () => node.uuid
    return { ref: refs[k], node }
  })
  const d = wgslFn(code.vertex.wgsl)(positionGeometry.xy, attribute('dropId', 'float'),
    ...['drClock', 'drView0', 'drView1', 'drView2', 'drLens', 'drSize', 'drClip'].map(U), texture(refs.drLips.value), texture(refs.drGrain.value)).toVar()
  const tone = varying(vec4(d.element(3)))
  const wall = wgslFn(`fn dropWall(uv:vec2f,clip:vec4f,opaque:texture_depth_2d,water:texture_depth_2d)->f32{
    let a=vec2i(textureDimensions(opaque));let b=vec2i(textureDimensions(water));
    var d=vec2f(textureLoad(opaque,clamp(vec2i(uv*vec2f(a)),vec2i(0),a-1),0),textureLoad(water,clamp(vec2i(uv*vec2f(b)),vec2i(0),b-1),0));
    if(clip.z>.5){d=1.-d;}
    let z=clip.x/((1.-d)+d*(clip.x/clip.y));
    return min(z.x,z.y);
  }`)(vec2(tone.z, tone.w.oneMinus()), U('drClip'), depth[0].node, depth[1].node)
  const local = varying(vec4(d.element(1))), scene = texture(refs.drScene.value), aspect = uniform(1)
  depth.push({ ref: refs.drScene, node: scene })
  const turned = vec2(local.w, local.z.negate()).mul(local.x).add(local.zw.mul(local.y))
  const behind = vec2(tone.z, tone.w).sub(turned.mul(turned.dot(turned).mul(.2).add(.12)).mul(vec2(1, aspect))).clamp(.005, .995)
  const world = scene.sample(vec2(behind.x, behind.y.oneMinus())).level(0).rgb.min(6)
  const m = new NodeMaterial()
  m.vertexNode = d.element(0)
  m.fragmentNode = wgslFn(code.fragment.wgsl)(local, varying(vec4(d.element(2))), tone, wall, world,
    ...['drView0', 'drView1', 'drView2', 'drClip', 'drSun', 'drLight', 'drSky', 'drDeep'].map(U))
  m.userData.sync = () => { for (const { ref, node } of depth) node.value = ref.value; aspect.value = refs.drAspect.value }
  return m
}

/**
 * Drops thrown by a createCascade(), up to 300,000. Attach with
 * `await water.setSplash(cloud)`: the water draws them over its own surface
 * against the depth of the scene and of the sheet. They cast no shadow.
 * `size` scales the radii, `sky` and `deep` are the linear colours a bead
 * shows upside down.
 */
export function createDropletCloud({ renderer, cascade, count = 100000, seed = 6138, size = 1,
  sun = [-.29, .79, -.54], sunlight = [1.5, 1.35, 1.14], sky = [.72, .9, 1.02], deep = [.015, .12, .16] } = {}) {
  if (!renderer?.isWebGPURenderer && !renderer?.isWebGLRenderer) throw new TypeError('Expected a Three.js renderer')
  if (!cascade?.spill || !cascade.lips) throw new TypeError('Expected a cascade')
  if (!Number.isInteger(count) || count < 1 || count > 300000) throw new RangeError('Expected 1 to 300000 drops')
  if (!Number.isFinite(seed) || !(size > 0 && size <= 8) || ![...sun, ...sunlight, ...sky, ...deep].every(Number.isFinite) || Math.hypot(...sun) < 1e-6)
    throw new RangeError('Invalid droplet cloud')
  const { spill, lips } = cascade, columns = lips.length
  const code = program({ level: spill.level, stage: spill.stage, flow: spill.analyticFlow, columns, seed })
  const data = new Float32Array(columns * 12), row = 4 * columns
  lips.forEach((l, i) => {
    data.set([l.x, l.z, l.crest, 0], 4 * i)
    data.set([l.lateral, l.ledge, 0, 0], row + 4 * i)
    // Freeze thresholds at the lip, half way down and at the foot.
    data.set(cascade.frostAt ? [0, .5, 1].map(f => cascade.frostAt(i, f)) : [2, 2, 2], 2 * row + 4 * i)
  })
  const lipMap = table(data, columns, 3)
  const grain = new DataTexture(spill.noise.lattice, 256, 256, RedFormat, FloatType)
  grain.minFilter = grain.magFilter = NearestFilter
  grain.wrapS = grain.wrapT = RepeatWrapping
  grain.needsUpdate = true
  // Until the first frame brings the picture behind the drops.
  const blank = new DataTexture(new Uint8Array([40, 50, 70, 255]), 1, 1)
  blank.needsUpdate = true
  const refs = Object.fromEntries(Object.keys(dropInputs).map(k => [k, { value: new Vector4() }]))
  Object.assign(refs, { drLips: { value: lipMap }, drGrain: { value: grain }, drDepth: { value: null }, drSurface: { value: null }, drScene: { value: blank }, drAspect: { value: 1 } })
  const l = Math.hypot(...sun)
  refs.drSun.value.set(sun[0] / l, sun[1] / l, sun[2] / l, 0)
  refs.drLight.value.set(...sunlight, 0)
  refs.drSky.value.set(...sky, 0)
  refs.drDeep.value.set(...deep, 0)
  refs.drSize.value.set(size, 1080, 1, 0)
  const quad = new PlaneGeometry(2, 2), geometry = new InstancedBufferGeometry()
  geometry.index = quad.index
  geometry.setAttribute('position', quad.attributes.position)
  geometry.setAttribute('dropId', new InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i), 1))
  geometry.instanceCount = count
  let object = null, disposed = false, amount = 1, job = null
  /** Resolves to one and the same object, or to null after dispose(). */
  function prepare(depth) {
    if (disposed) return Promise.resolve(null)
    job ??= make(depth).catch(error => { job = null; throw error })
    return job.then(made => disposed ? null : made)
  }
  async function make(depth) {
    refs.drDepth.value = refs.drSurface.value = depth
    const material = renderer.isWebGPURenderer ? await gpuMaterial(code, refs) :
      new ShaderMaterial({ uniforms: refs, vertexShader: classicVertex(code.vertex.glsl), fragmentShader: classicFragment(code.fragment.glsl) })
    // Disposed while the modules were loading.
    if (disposed) { material.dispose(); return null }
    Object.assign(material, { name: 'WateryJS droplets', transparent: true, depthTest: false, depthWrite: false, blending: NormalBlending })
    object = new Mesh(geometry, material)
    object.name = 'WateryJS droplets'
    object.frustumCulled = object.castShadow = false
    object.renderOrder = 10
    if (material.userData.sync) object.onBeforeRender = material.userData.sync
    return object
  }
  /** Called by the water pass: camera, seconds, opaque depth, sheet depth, output height, opaque colour. */
  function frame(camera, t, depth, surface, height, scene) {
    if (disposed) throw new Error('Droplet cloud has been disposed')
    if (!Number.isFinite(t)) throw new RangeError('Expected finite droplet time')
    refs.drDepth.value = depth
    refs.drSurface.value = surface ?? depth
    refs.drScene.value = scene ?? blank
    refs.drAspect.value = camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[0]
    const m = camera.matrixWorld.elements, p = camera.projectionMatrix.elements
    for (let i = 0; i < 3; i++) {
      const x = m[4 * i], y = m[4 * i + 1], z = m[4 * i + 2]
      refs['drView' + i].value.set(x, y, z, -(x * m[12] + y * m[13] + z * m[14]))
    }
    refs.drLens.value.set(p[0], p[5], p[8], p[9])
    refs.drClip.value.set(camera.near, camera.far, camera.reversedDepth ? 1 : 0, 0)
    refs.drSize.value.y = height
    refs.drClock.value.set(t, spill.tail(t), spill.analyticFlow ? 0 : spill.head(t), cascade.freeze ?? 0)
    if (object) object.visible = amount > 0 && refs.drSize.value.z > 0
  }
  function dispose() {
    if (disposed) return
    disposed = true
    object?.removeFromParent()
    object?.material.dispose()
    object = null
    geometry.dispose(); quad.dispose(); lipMap.dispose(); grain.dispose(); blank.dispose()
  }
  return { prepare, frame, dispose, refs, get object() { return object },
    get opacity() { return refs.drSize.value.z },
    set opacity(v) {
      if (!(v >= 0 && v <= 1)) throw new RangeError('Invalid droplet opacity')
      refs.drSize.value.z = v
    },
    get count() { return geometry.instanceCount },
    /** Show fewer drops, 0 to the initial count. */
    set count(n) {
      if (!Number.isInteger(n) || n < 0 || n > count) throw new RangeError('Invalid droplet count')
      geometry.instanceCount = n; amount = n
    } }
}
