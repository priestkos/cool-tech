import {DepthTexture,HalfFloatType,LinearFilter,LinearMipmapLinearFilter,RenderTarget,Vector2,Vector4,WebGPUCoordinateSystem} from 'three'

const size=new Vector2()
/**
 * What an ice material made with `within: view` shows through its body:
 * colour and depth of the host scene without that ice. Call capture() before
 * every picture, with the camera of that picture. `sight` is the way in metres
 * after which a third of an enclosed object is left. `scale` sizes the picture.
 */
export function createIceView({sight=.5,scale=1}={}){
  if(!(sight>0&&sight<1e4))throw RangeError('Invalid sight through ice')
  if(!(scale>=.1&&scale<=1))throw RangeError('Invalid scale of an ice view')
  const make=(w,h)=>{
    const t=new RenderTarget(w,h,{type:HalfFloatType,depthTexture:new DepthTexture(w,h),minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,generateMipmaps:true})
    t.texture.name='Enclosed colour';t.depthTexture.name='Enclosed depth'
    return t
  }
  // A picture cannot read itself. While it is drawn the ice holds the blank.
  const target=make(1,1),blank=make(1,1),nodes=[]
  const uniforms={seenColor:{value:blank.texture},seenDepth:{value:blank.depthTexture},
    seenLens:{value:new Vector4(1,1,0,0)},seenRange:{value:new Vector4(-1,-1,-1,0)},seenWay:{value:new Vector4(sight,0,0,0)}}
  const way=uniforms.seenWay.value
  let live=true
  function show(t){
    uniforms.seenColor.value=t.texture;uniforms.seenDepth.value=t.depthTexture
    for(const [c,d] of nodes){c.value=t.texture;d.value=t.depthTexture}
  }
  return {
    uniforms,texture:target.texture,
    get sight(){return way.x},
    set sight(v){if(!(v>0&&v<1e4))throw RangeError('Invalid sight through ice');way.x=v},
    // The node material reads its textures through nodes of its own.
    link(color,depth){nodes.push([color,depth])},
    capture(renderer,scene,camera){
      if(!live)throw Error('Ice view disposed')
      renderer.getDrawingBufferSize(size)
      const before=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0
      if(before)size.set(before.width,before.height)
      target.setSize(Math.max(1,Math.round(size.x*scale)),Math.max(1,Math.round(size.y*scale)))
      show(blank)
      // The ice discards itself here, so that its shadow stays in the maps.
      way.y=-1
      try{
        renderer.setRenderTarget(target)
        if(!renderer.autoClear)renderer.clear()
        renderer.render(scene,camera)
      }finally{
        renderer.setRenderTarget(before,face,mip);way.y=0
      }
      show(target)
      const e=camera.projectionMatrix.elements
      uniforms.seenLens.value.set(e[0],e[5],e[8],e[9])
      uniforms.seenRange.value.set(e[10],e[14],e[11],e[15])
      way.z=camera.coordinateSystem===WebGPUCoordinateSystem||camera.reversedDepth?1:0
      way.y=1
    },
    dispose(){
      if(!live)return
      live=false;way.y=0;show(blank);target.depthTexture.dispose();target.dispose();blank.depthTexture.dispose();blank.dispose()
    }
  }
}

// The same source for both renderers. Picture coordinates start at the lower
// left; FETCH and SEE turn them where a framebuffer starts at the top.
const source=`
fn iceGap(uv:vec2f,at:vec3f,range:vec4f,way:vec4f,DEPTH)->f32{
  let d:f32=FETCH(uv);
  let ndc:f32=mix(2.*d-1.,d,way.z);
  let z:f32=(range.y-ndc*range.w)/(ndc*range.z-range.x);
  return (at.z-z)*mix(1.,length(at)/max(.0001,-at.z),-range.z);
}
fn iceAim(at:vec3f,lens:vec4f,range:vec4f)->vec2f{
  let w:f32=range.z*at.z+range.w;
  return clamp(vec2f(.5)+.5*(lens.xy*at.xy+lens.zw*at.z)/w,vec2f(.0005),vec2f(.9995));
}
fn iceSeen(at:vec3f,ray:vec3f,mask:vec4f,inner:vec4f,absorb:vec3f,lens:vec4f,range:vec4f,way:vec4f,COLOR,DEPTH)->vec4f{
  if(way.y<.5){return vec4f(0.);}
  let clear:f32=(1.-mask.x)*(1.-.7*mask.y)*(1.-.8*clamp(inner.x+.5*inner.y,0.,1.));
  if(clear<.004){return vec4f(0.);}
  // The straight line tells how deep the body lies, the bent one where it shows.
  let first:f32=clamp(iceGap(iceAim(at,lens,range),at,range,way,DEPTHARG),0.,2.*way.x);
  let spot:vec2f=iceAim(at+ray*first,lens,range);
  // Cloud in the ice spreads the picture with depth.
  let w:f32=abs(range.z*at.z+range.w);
  let blur:f32=first*(.012+.1*mask.y+.03*inner.w);
  let reach:vec2f=.5*lens.xy*blur/w;
  let lod:f32=log2(max(1.,.7*reach.y*WIDE));
  var sum:vec4f=vec4f(0.);
  for(var i:i32=0;i<9;i=i+1){
    let k:f32=f32(i);
    let uv:vec2f=clamp(spot+reach*sqrt(k/8.)*vec2f(cos(2.4*k),sin(2.4*k)),vec2f(.0005),vec2f(.9995));
    let gap:f32=iceGap(uv,at,range,way,DEPTHARG);
    let part:f32=step(0.,gap)*exp(-max(0.,gap)/way.x);
    sum=sum+vec4f(min(SEE(uv,lod),vec3f(64.))*exp(-absorb*max(0.,gap))*part,part);
  }
  return sum*(clear/9.);
}`
const parts=s=>s.split(/(?=\bfn\s)/).filter(x=>/^fn\s/.test(x))
export const seenWGSL=parts(source.replaceAll('DEPTHARG','deep').replaceAll('DEPTH','deep:texture_depth_2d').replaceAll('COLOR','color:texture_2d<f32>,color_s:sampler')
  .replace('FETCH(uv)','textureLoad(deep,vec2i(vec2f(uv.x,1.-uv.y)*vec2f(textureDimensions(deep))),0)')
  .replace('SEE(uv,lod)','textureSampleLevel(color,color_s,vec2f(uv.x,1.-uv.y),lod).rgb').replace('WIDE','f32(textureDimensions(deep).y)'))
export const seenSource=source.replaceAll('DEPTHARG','deep').replaceAll('DEPTH','highp sampler2D deep').replaceAll('COLOR','sampler2D color')
  .replace('FETCH(uv)','texelFetch(deep,ivec2(uv*vec2f(textureSize(deep,0))),0).x')
  .replace('SEE(uv,lod)','textureLod(color,uv,lod).rgb').replace('WIDE','float(textureSize(deep,0).y)')
