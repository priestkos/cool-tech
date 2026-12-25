import {DataTexture,LinearFilter,Mesh,PlaneGeometry,RenderTarget,Scene,Vector4} from 'three'

// Resolve the two active survey slices once per change into the same
// byte texture read by currents, splashes, reflections and shoreline foam.
// The precise integer rounding matches shoreStages().data on the CPU.
const resolve=/* wgsl */`
fn bankAt(uv:vec2f,grid:vec4f,stages:texture_2d<f32>)->vec4f{
  let page=vec2i(0,i32(grid.y));
  let p=vec2i(uv*grid.xy)+page*i32(grid.z);
  let a=round(textureLoad(stages,p,0)*255.);
  let b=round(textureLoad(stages,p+page,0)*255.);
  return floor((a*(32.-grid.w)+b*grid.w+vec4f(16.))/32.)/255.;
}`

export function createShoreGrid(field,native,limit){
  const {width,height,stack,stages}=field
  if(!native||!(stack instanceof Uint8Array)||!stages||height*stages.length>limit||
    stack.length!==width*height*4*stages.length)return null
  const pages=new DataTexture(stack,width,height*stages.length)
  pages.name='WateryJS shore levels';pages.needsUpdate=true
  const target=new RenderTarget(width,height,{minFilter:LinearFilter,magFilter:LinearFilter,depthBuffer:false})
  target.texture.name='WateryJS shoreline'
  const grid=new Vector4(width,height,-1,-1)
  const material=native.gridPass(resolve,grid,[{map:pages}])
  material.depthTest=material.depthWrite=material.toneMapped=false
  const mesh=new Mesh(new PlaneGeometry(2,2),material),scene=new Scene()
  mesh.frustumCulled=false;scene.add(mesh)
  let draws=0,lower=-1,weight=-1
  function update(renderer,camera){
    if(lower===field.lower&&weight===field.weight)return
    grid.z=field.lower;grid.w=field.weight
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    // Publish only after a successful pass. A throwing host must be able
    // to retry this exact stage even when time and level stay unchanged.
    lower=grid.z;weight=grid.w
    draws++
  }
  return {texture:target.texture,update,get draws(){return draws},dispose(){
    pages.dispose();target.dispose();mesh.geometry.dispose();material.dispose()
  }}
}
