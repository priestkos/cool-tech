import * as T from 'three'
import {createSWERippleField,SWE_STEP_GLSL} from '../src/index.js'

// XZ in metres. The red channel is elevation, green is the per-tick change.
export function createRipples(renderer,bed){
  const n=128, span=32, sim=createSWERippleField({size:n,worldExtent:span,waveSpeed:.32,damping:.984})
  const mask=new Uint8Array(n*n)
  for(let z=0;z<n;z++)for(let x=0;x<n;x++)
    mask[x+n*z]=bed((x+.5)/n*span-span/2,(z+.5)/n*span-span/2)>=0?255:0
  const obstacles=new T.DataTexture(mask,n,n,T.RedFormat)
  obstacles.needsUpdate=true
  let src=new T.WebGLRenderTarget(n,n,{type:T.HalfFloatType,format:T.RGFormat,depthBuffer:false}),dst=src.clone()
  const u={uPrevField:null,uObstacleMap:obstacles,uTexelSize:new T.Vector2(1/n,1/n),uShiftUV:new T.Vector2(),
    uFlowDir:new T.Vector2(),uDamping:sim.stats().damping,uWaveSpeed:sim.stats().waveSpeed,
    uImpulseCount:0,uImpulses:sim.getImpulseBuffer().data}
  for(const key in u)u[key]={value:u[key]}
  const pass=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:'in vec3 position;in vec2 uv;out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    // Keep an explicit four-channel output on ANGLE. The RG target
    // stores just elevation and velocity.
    fragmentShader:SWE_STEP_GLSL.replace('#version 300 es','')
      .replace('out vec2 fragOut;', 'out vec4 fragOut;')
      .replaceAll('fragOut = vec2(0.0);','fragOut = vec4(0.0);')
      .replace('fragOut = vec2(clamp','vec2 rim=min(vUv,1.-vUv); fragOut=vec4(0.); fragOut.rg = mix(.70,1.,smoothstep(.0,.06,min(rim.x,rim.y)))*vec2(clamp')})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),pass),cam=new T.Camera()
  quad.frustumCulled=false
  function reset(){
    sim.consumeImpulses()
    const old=renderer.getRenderTarget(),colour=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
    renderer.setClearColor(0,0)
    try{for(const t of [src,dst]){renderer.setRenderTarget(t);renderer.clear()}}
    finally{renderer.setRenderTarget(old);renderer.setClearColor(colour,alpha)}
  }
  reset()
  return {reset,get texture(){return src.texture},
    hit(x,z,a=.24){return sim.addImpulse(x,z,a,.81)},
    step(x,z,vx,vz,tick,flow){
      if(tick%3===0&&Math.hypot(vx,vz)>.2)sim.addImpulse(x+(tick%2?.54:-.54),z,.063,.49)
      const old=renderer.getRenderTarget()
      u.uPrevField.value=src.texture;u.uImpulseCount.value=sim.getImpulseBuffer().count
      u.uFlowDir.value.set(0,flow/60*n/span)
      renderer.setRenderTarget(dst)
      try{renderer.render(quad,cam);[src,dst]=[dst,src];sim.consumeImpulses()}
      finally{renderer.setRenderTarget(old)}
    },
    dispose(){quad.geometry.dispose();pass.dispose();src.dispose();dst.dispose();obstacles.dispose()}
  }
}
