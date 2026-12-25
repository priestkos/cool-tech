import {WebGLRenderTarget,HalfFloatType,UnsignedByteType,DepthTexture,UnsignedIntType,
  DepthFormat,RGBAFormat,Vector2,Vector4} from 'three';

function perspective(camera){
  return camera?.isPerspectiveCamera&&!camera.reversedDepth&&camera.near>0&&
    Number.isFinite(camera.far)&&camera.far>camera.near;
}
function opaque(target){
  if(!target?.isWebGLRenderTarget||target.isWebGLCubeRenderTarget||target.isWebGLArrayRenderTarget||
    target.isWebGL3DRenderTarget||target.textures.length!==1||target.scissorTest)return false;
  const {viewport:v,width:w,height:h,depthTexture:d}=target;
  return w>0&&h>0&&!v.x&&!v.y&&v.z===w&&v.w===h&&target.depthBuffer&&
    d?.isDepthTexture&&d.format===DepthFormat&&d.compareFunction==null;
}

// A pre-resolved colour/depth pair can be bound directly. For a single
// WebGL2 scene pass, attach to the first transparent water meshes instead.
// The caller owns the renderer, source targets, materials and mesh data.
export function createWaterCapture({type=HalfFloatType,name='Water · opaque scene'}={}){
  if(type!==HalfFloatType&&type!==UnsignedByteType)throw new TypeError('Expected RGBA16F or RGBA8 capture');
  const layer=new WebGLRenderTarget(1,1,{type,depthTexture:new DepthTexture(1,1,UnsignedIntType)});
  layer.texture.name=name;
  const uniforms={waterBedColor:{value:layer.texture},waterBedDepth:{value:layer.depthTexture},
    waterPixel:{value:new Vector2(1,1)},waterClip:{value:new Vector4(.1,1,.5,.5)},
    waterProjectionOffset:{value:new Vector2()},waterCapture:{value:0}};
  const stats={resolves:0,allocation:[0,0],active:false};
  const hooks=new Map(),screen=new Vector2();
  let stopped=false,renderer=null,view=null,expected=null,source=null,srcFB=null,dstFB=null;
  function reset(){
    view=expected=null;
    stats.active=false;
    uniforms.waterCapture.value=0;
    uniforms.waterBedColor.value=layer.texture;
    uniforms.waterBedDepth.value=layer.depthTexture;
  }
  function forget(){
    source?.removeEventListener('dispose',forget);
    source=srcFB=null;
    reset();
  }
  function restored(){forget();dstFB=null}
  function activate(camera,target){
    // Read projection offsets at draw time, including temporal jitter.
    const m=camera.projectionMatrix.elements;
    uniforms.waterClip.value.set(camera.near,camera.far,.5*m[0],.5*m[5]);
    uniforms.waterProjectionOffset.value.set(-.5*m[8],-.5*m[9]);
    uniforms.waterPixel.value.set(1/target.width,1/target.height);
    uniforms.waterBedColor.value=target.texture;
    uniforms.waterBedDepth.value=target.depthTexture;
    uniforms.waterCapture.value=1;
    stats.active=true;
    return true;
  }
  function bind(camera,target){
    reset();
    if(stopped||!perspective(camera)||!opaque(target))return false;
    if(source!==target){
      forget();
      source=target;
      source.addEventListener('dispose',forget);
    }
    return activate(camera,target);
  }
  function compatible(target){
    return opaque(target)&&target!==layer&&target.texture.type===type&&
      target.texture.format===RGBAFormat&&target.depthTexture.type===UnsignedIntType;
  }
  function prepare(owner,camera,target=owner.getRenderTarget()){
    reset();
    if(stopped||!perspective(camera)||!owner.isWebGLRenderer||owner.capabilities.logarithmicDepthBuffer||
      owner.capabilities.reversedDepthBuffer||(target&&!compatible(target)))return false;
    if(renderer!==owner){
      renderer?.domElement.removeEventListener('webglcontextrestored',restored);
      restored();
      renderer=owner;
      renderer.domElement.addEventListener('webglcontextrestored',restored);
    }
    if(target)screen.set(target.width,target.height);
    else renderer.getDrawingBufferSize(screen);
    if(!screen.x||!screen.y)return false;
    if(!dstFB||layer.width!==screen.x||layer.height!==screen.y){
      forget();
      layer.setSize(screen.x,screen.y);
      const previous=renderer.getRenderTarget(),gl=renderer.getContext();
      const face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
      try{
        renderer.setRenderTarget(layer);
        dstFB=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
        if(gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)dstFB=null;
      }finally{renderer.setRenderTarget(previous,face,level)}
      stats.allocation=[screen.x,screen.y];
    }
    if(!dstFB)return false;
    view=camera;
    expected=target;
    return true;
  }
  function resolve(owner,camera){
    if(stopped||stats.active||owner!==renderer||!view||camera!==view)return false;
    const target=renderer.getRenderTarget();
    if((expected&&target!==expected)||!compatible(target)||target.width!==layer.width||
      target.height!==layer.height||renderer.getActiveMipmapLevel()!==0)return false;
    const gl=renderer.getContext();
    if(source!==target||!srcFB){
      // Three reallocates framebuffers on target disposal, including resize.
      // No synchronous handle queries in the steady-state render loop.
      source?.removeEventListener('dispose',forget);
      source=target;
      source.addEventListener('dispose',forget);
      srcFB=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    }
    if(!srcFB)return false;
    const cache=renderer.state,{width:w,height:h}=layer;
    cache.bindFramebuffer(gl.READ_FRAMEBUFFER,srcFB);
    cache.bindFramebuffer(gl.DRAW_FRAMEBUFFER,dstFB);
    try{
      gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    }finally{cache.bindFramebuffer(gl.FRAMEBUFFER,srcFB)}
    stats.resolves++;
    return activate(camera,layer);
  }
  function watch(mesh,order){
    if(stopped)throw new Error('Water capture disposed');
    if(hooks.has(mesh))return hooks.get(mesh);
    const previous=mesh.onBeforeRender,oldOrder=mesh.renderOrder;
    if(order!==undefined)mesh.renderOrder=order;
    function draw(owner,scene,camera,...args){
      previous.call(this,owner,scene,camera,...args);
      resolve(owner,camera);
    }
    function detach(){
      if(hooks.get(mesh)!==detach)return;
      if(mesh.onBeforeRender===draw)mesh.onBeforeRender=previous;
      if(order!==undefined&&mesh.renderOrder===order)mesh.renderOrder=oldOrder;
      hooks.delete(mesh);
    }
    mesh.onBeforeRender=draw;
    hooks.set(mesh,detach);
    return detach;
  }
  function dispose(){
    if(stopped)return;
    stopped=true;
    for(const detach of hooks.values())detach();
    renderer?.domElement.removeEventListener('webglcontextrestored',restored);
    renderer=null;
    restored();
    layer.dispose();
  }
  return {uniforms,stats,watch,prepare,resolve,bind,reset,dispose};
}
