import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, PerspectiveCamera, RenderTarget } from 'three'

// Capture the canopy, shores and bottom from the crossing site. The last
// tile provides a coherent return when an underwater ray misses the survey.
export function createAirProbe(renderer,{size=384,type=HalfFloatType,samples=0}={}) {
  if (!Number.isInteger(size)||size<64||size>2048)throw new RangeError('Invalid air probe size')
  // Three per cent guard bands keep the filtered footprint in its
  // own face. The fragment pass clamps the LOD to the available apron.
  const scale=.94
  const target=new RenderTarget(3*size,2*size,{type,samples,minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,generateMipmaps:true})
  target.texture.userData.wateryProbeScale=scale
  target.texture.name='WateryJS shore, canopy and bed'
  const camera=new PerspectiveCamera(2*Math.atan(1/scale)*180/Math.PI,1,.024,250)
  const directions=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0],[0,1,0],[0,-1,0]]
  let disposed=false
  return {
    texture:target.texture,
    capture(scene,x,level,z){
      if(disposed)throw Error('Air probe disposed')
      if(![x,level,z].every(Number.isFinite))throw new RangeError('Expected finite probe origin')
      const previous=renderer.getRenderTarget(),clear=renderer.autoClear
      const solid=scene.background?.isColor,clearColour=renderer.autoClearColor
      const face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0
      try {
        camera.position.set(x,level+.038,z)
        renderer.autoClear=false
        target.viewport.set(0,0,size*3,size*2)
        renderer.setRenderTarget(target)
        renderer.clear(true,true,true)
        for(let i=0;i<directions.length;i++){
          const [dx,dy,dz]=directions[i]
          camera.up.set(0,1-Math.abs(dy),dy)
          camera.lookAt(x+dx,camera.position.y+dy,z+dz)
          // Three's WebGPU backend uses top-left viewports. The shared
          // sampler already inverts texture V within the complete image.
          const row=renderer.isWebGPURenderer ? 1-Math.floor(i/3) : Math.floor(i/3)
          target.viewport.set(i%3*size,row*size,size,size)
          renderer.setRenderTarget(target)
          // A solid Scene.background forces a target-wide clear even when
          // autoClear is false. Paint it once, preserving earlier faces.
          if(solid)renderer.autoClearColor=i===0
          renderer.render(scene,camera)
        }
        return target.texture
      } finally {
        renderer.setRenderTarget(previous,face,mip)
        renderer.autoClear=clear
        if(solid)renderer.autoClearColor=clearColour
      }
    },
    dispose(){if(!disposed)target.dispose();disposed=true}
  }
}
