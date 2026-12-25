import { DoubleSide, NodeMaterial } from 'three/webgpu'
import { attribute, varying, vertexIndex, ivec2, positionLocal, positionView, sampler, screenCoordinate, texture, uniform, uv, vec4, wgslFn } from 'three/tsl'
import { images, inputs } from './pass.js'
import { surfaceVariant } from './surface-variant.js'
import { wakeInputs, wakeImages } from './wake-field.js'
import { stepInputs, stepImages } from './dynamics.js'
import { interfaceImages, interfaceInputs } from './interface.js'
import { lightInputs, lightImages } from './light-field.js'
import { driftInputs } from './foam-drift.js'
import { fieldInputs, fieldImages } from './contact.js'
import source, { shedding, particle, pigment, sunlight, simulation, deformation, boundary, contact as touching } from './surface-wgsl.js'

export const createPass = (refs,medium,off) => create(refs,inputs,images,surfaceVariant(source,medium,off),'surface')
export const createInterfacePass = refs => create(refs,interfaceInputs,interfaceImages,boundary,'interface')
export const createLightPass = refs => create(refs,lightInputs,lightImages,sunlight,'sun rays')
export const createWakePass = refs => create(refs,wakeInputs,wakeImages,shedding,'vortex shedding')
export const createStep = refs => create(refs,stepInputs,stepImages,simulation,'local dynamics')
export const createContactPass = refs => create(refs,fieldInputs,fieldImages,touching,'contact field')

// Offscreen material grids share texel indices across both backends.
// Invert only the raster coordinate. Raw textureLoad reads stay untouched.
export function gridPass(source,clock,images) {
  const m=new NodeMaterial()
  const args=[uv().flipY(),uniform(clock)]
  for(const image of images) {
    const node=texture(image.map)
    args.push(node)
    if(image.sampler)args.push(sampler(node))
  }
  m.fragmentNode=wgslFn(source)(...args)
  m.vertexNode=vec4(positionLocal.xy,.5,1)
  return m
}

// The surface shader reads plain depth. On one surface the mean of the four
// samples is the depth at the pixel centre, so a thin film on a flat beach
// meets the ground where it did without samples. Across an edge the mean would
// invent a receiver between a leaf and the water: keep one sample there.
// WebGL 2 gets a single sample from three's own blit.
export function createDepthPass(map) {
  const m=new NodeMaterial()
  m.name='WateryJS depth resolve'
  m.depthTest=false
  m.toneMapped=false
  m.vertexNode=vec4(positionLocal.xy,.5,1)
  m.depthNode=wgslFn(`fn resolveDepth(at:vec2f,map:texture_depth_multisampled_2d)->f32{
    let p=vec2i(at);
    let d=vec4f(textureLoad(map,p,0),textureLoad(map,p,1),textureLoad(map,p,2),textureLoad(map,p,3));
    let low=min(min(d.x,d.y),min(d.z,d.w));
    let high=max(max(d.x,d.y),max(d.z,d.w));
    // Distance goes with 1/(1-d), or with 1/d when depth is reversed.
    if(1.-low>(1.-high)*1.02||high>low*1.02){return d.x;}
    return dot(d,vec4f(.25));
  }`)(screenCoordinate.xy,texture(map))
  m.fragmentNode=vec4(0)
  return m
}

function create(refs,inputs,images,source,name) {
  const values = [uv()]
  const textures = []
  for (const [key, type] of Object.entries(inputs)) values.push(uniform(refs[key].value, type))
  for (const [key, kind] of Object.entries(images)) {
    const ref = refs[key]
    const node = texture(ref.value)
    // Optional passes may initially alias the opaque buffer. Keep bindings
    // independent when the host turns on a sheet or mirror after first draw.
    node.getUniformHash = () => node.uuid
    textures.push({ ref, node })
    values.push(node)
    if (kind !== 'depth') values.push(sampler(node))
  }
  const material = new NodeMaterial()
  material.name = 'WateryJS '+name
  const shader=wgslFn(source)(...values)
  if (name==='interface') {
    material.side=DoubleSide
    material.positionNode=shader.xyz
    material.fragmentNode=vec4(1)
    material.toneMapped=false
  } else {
    material.depthTest = material.depthWrite = false
    material.vertexNode = vec4(positionLocal.xy, 0.5, 1)
    material.fragmentNode = shader
  }
  material.userData.sync = () => {
    for (const { ref, node } of textures) node.value = ref.value
  }
  return material
}

// Fetch a centred stencil from the immutable profile texture. The vertex
// stage owns displacement and the normal, including the underside of a lip.
export function gridMaterial(refs,exit=false) {
  const grid=texture(refs.profileMap.value)
  const data=uniform(refs.clockData.value), shape=uniform(refs.shape.value)
  const evaluate=wgslFn(`
fn waterGrid(map:texture_2d<f32>, id:u32, delta:vec2i, clockData:vec4f, shape:vec4f)->vec4f{
  let dims=vec2i(clockData.yz);
  let row=i32(id)/dims.x;
  let lower=row>=dims.y;
  let index=vec2i(i32(id)%dims.x,select(row,row-dims.y,lower));
  let lo=vec2i(0,select(0,i32(shape.w),lower));
  let origin=clamp(index+delta,lo,dims-1)*vec2i(2,1);
  let a=textureLoad(map,origin+vec2i(1,0),0);
  let p=waDisplace(textureLoad(map,origin,0),a,clockData,shape);
  return vec4f(p.x,select(p.y,p.y-a.z,lower),p.zw);
}
${deformation}`)
  const sample=(x,z)=>evaluate(grid,vertexIndex,ivec2(x,z),data,shape)
  const centre=sample(0,0).toVar()
  if(exit){
    // Store view metres in the spare colour buffer. The bed depth
    // binding remains free for total internal reflection and caustics.
    const material=new NodeMaterial()
    material.name='WateryJS exit distance'
    material.toneMapped=false
    material.positionNode=centre.xyz
    material.fragmentNode=wgslFn(`
fn waterRear(view:vec3f)->vec4f{
  let n=cross(dpdx(view),dpdy(view));
  let incidence=abs(dot(n,view))*inverseSqrt(max(1e-28,dot(n,n)*dot(view,view)));
  return vec4f(-view.z,incidence,0.,-1.);
}`)(positionView)
    return material
  }
  const normal=wgslFn(`
fn waterGridNormal(u:vec3f,v:vec3f,id:u32,data:vec4f)->vec3f{
  let n=cross(v,u);
  return select(n,-n,id>=u32(data.y*data.z))*inverseSqrt(max(1e-16,dot(n,n)));
}`)
  const film=wgslFn(`
fn waterGridFilm(map:texture_2d<f32>,id:u32,data:vec4f,foam:f32)->vec3f{
  if(data.w<1.5){return vec3f(foam,1.,1.);}
  let col=i32(data.y);
  let row=i32(id)/col;
  let lower=row>=i32(data.z);
  let cell=vec2i(2*(i32(id)%col)+1,select(row,row-i32(data.z),lower));
  let chart=textureLoad(map,cell,0);
  if(data.w>2.5){return vec3f(foam,chart.x*10.-7.,chart.y);}
  return vec3f(foam,chart.x,select(chart.y,min(chart.y,chart.w),lower));
}`)
  const encode=wgslFn(`
fn waterGridEncode(n:vec3f,film:vec3f,data:vec4f)->vec4f{
  if(film.z<0.){discard;}
  var oct=n.xz/max(1e-7,dot(abs(n),vec3f(1.)));
  if(n.y<0.){oct=(vec2f(1.)-abs(oct.yx))*(step(vec2f(0.),oct)*2.-1.);}
  var encoded=film.xy;
  if(data.w>2.5){
    let tile=clamp(floor(4.*film.y+.5),-24.,24.);
    encoded=vec2f(tile+.875*clamp(film.x,0.,1.),film.y-.25*tile);
  }
  return vec4f(.5+.5*oct,encoded);
}`)
  const u=sample(1,0).xyz.sub(sample(-1,0).xyz)
  const v=sample(0,1).xyz.sub(sample(0,-1).xyz)
  const material=new NodeMaterial()
  material.name='WateryJS displaced sheet'
  material.side=DoubleSide
  material.toneMapped=false
  material.positionNode=centre.xyz
  material.fragmentNode=encode(varying(normal(u,v,vertexIndex,data)),varying(film(grid,vertexIndex,data,centre.w)),data)
  return material
}

export function driftMaterial(refs){
  const paths=texture(refs.drPaths.value),noise=texture(refs.drNoise.value),cells=texture(refs.drCells.value)
  const contact=texture(refs.drContact.value)
  contact.getUniformHash=()=>contact.uuid
  const controls=Object.keys(driftInputs).map(k=>k==='drSeed'?attribute('drSeed','vec4'):uniform(refs[k].value,'vec4'))
  const pose=wgslFn(particle)(uv(),...controls,paths,sampler(paths),contact,sampler(contact)).toVar()
  const mask=varying(vec4(uv(),pose.zw))
  const material=new NodeMaterial()
  material.name='WateryJS foam drift'
  material.vertexNode=vec4(pose.xy,.5,1)
  material.fragmentNode=wgslFn(pigment)(mask.xy,mask,noise,sampler(noise),cells,sampler(cells))
  material.userData.sync=()=>{contact.value=refs.drContact.value}
  return material
}
