import {
  DataTexture, FloatType, RedFormat, LinearFilter,
  NearestFilter, Mesh, RepeatWrapping, RenderTarget, Scene, PlaneGeometry, Vector4, ShaderMaterial
} from 'three'
import {shaderPair} from './offshore/dialect.js'
import {compileAhead} from './compile.js'

export function table(data,w,h) {
  const t=new DataTexture(data,w,h,undefined,FloatType)
  t.needsUpdate=true
  return t
}

// Integer controls are fetched without filtering. Only the material
// lattice and optional shallow-water chart have samplers.
export function gridProgram(fn,library) {
  const load=/LOAD\((\w+),([^,()]+),([^,()]+)\)/g
  const wg=s=>s.replace(load,'textureLoad($1,vec2i($2,$3),0)')
  const gl=s=>s.replace(load,'texelFetch($1,vec2i($2,$3),0)')
    .replace(/(\w+): texture_2d<f32>/g,'sampler2D $1')
  return {wgsl:shaderPair(wg(fn),wg(library)).wgsl,glsl:shaderPair(gl(fn),gl(library)).glsl}
}

// Each station gets two RGBA32F texels: position + foam and material
// coordinates + clipping. All camera, front and exit passes reuse them.
export function sheetGrid(native,{name,columns,rows,code,control,rail,noise,raw=false,runout,prepare,frost}){
  const values=raw?noise:
    Uint8Array.from(noise,x=>Math.round(x*127.5+127.5))
  const grain=new DataTexture(values,256,256,RedFormat,raw?FloatType:undefined)
  grain.minFilter=grain.magFilter=raw?NearestFilter:LinearFilter
  grain.wrapS=grain.wrapT=RepeatWrapping
  grain.needsUpdate=true
  const clock=new Vector4(0,2*columns,rows,0)
  const target=new RenderTarget(2*columns,rows,{type:FloatType,depthBuffer:false,minFilter:NearestFilter,magFilter:NearestFilter})
  target.texture.name='WateryJS · '+name+' grid'
  const build=(code,extra)=>native?native.gridPass(code.wgsl,clock,[{map:control},{map:rail},{map:grain,sampler:!raw},...(extra?[extra]:[])]):
    new ShaderMaterial({
      uniforms:{clock:{value:clock},control:{value:control},rail:{value:rail},grain:{value:grain},runout:{value:extra?.map??null}},
      vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,.5,1.);}',
      fragmentShader:'varying vec2 vUV;uniform vec4 clock;uniform sampler2D control,rail,grain,runout;\n'+code.glsl+
        '\nvoid main(){gl_FragColor=sheetVertex(vUV,clock,control,rail,grain'+(extra?',runout':'')+');}'})
  const dress=m=>{
    m.depthTest=m.depthWrite=m.toneMapped=false
    m.name='WateryJS · '+name+' stations'
    return m
  }
  const material=dress(build(code,runout&&{map:runout.texture,sampler:true}))
  // Built when the first ice forms. Until then nothing of it exists.
  let icy=null
  const ice=()=>{
    if(icy)return icy
    icy=new Mesh(mesh.geometry,dress(build(frost.code(),{map:frost.table()})))
    icy.frustumCulled=icy.visible=false;scene.add(icy)
    return icy
  }
  const scene=new Scene(),mesh=new Mesh(new PlaneGeometry(2,2),material)
  mesh.frustumCulled=false;scene.add(mesh)
  function update(renderer,camera,t){
    clock.x=t
    prepare(t,clock)
    control.needsUpdate=true
    const cold=!!frost?.frozen()
    if(cold)ice()
    if(icy)icy.visible=cold
    mesh.visible=!cold
    renderer.setRenderTarget(target);renderer.render(scene,camera)
  }
  return {texture:target.texture,update,
    /** Compile the frozen state while the liquid one keeps running. */
    warm:(renderer,camera)=>compileAhead(renderer,ice(),camera,scene,target),dispose(){
    target.dispose();material.dispose();icy?.material.dispose();mesh.geometry.dispose()
    control.dispose();rail.dispose();grain.dispose()
  }}
}
