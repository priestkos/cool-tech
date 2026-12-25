import { DepthTexture, HalfFloatType, LinearFilter, OrthographicCamera, RenderTarget } from 'three'

// A reusable top-down layer for offscreen bottom rays. Capture only when
// the bed, static objects, illumination or gauge change. No camera history.
export function createBedSurvey(renderer,{minX,minZ,maxX,maxZ,level=0,depth=4,
    width=1024,height=width,type=HalfFloatType}={}) {
  if (![minX,minZ,maxX,maxZ,level,depth].every(Number.isFinite) || !(maxX>minX && maxZ>minZ && depth>0) ||
      ![width,height].every(n=>Number.isInteger(n) && n>=2 && n<=8192)) throw new RangeError('Invalid bed survey')
  const target=new RenderTarget(width,height,{type,depthTexture:new DepthTexture(width,height),
    magFilter:LinearFilter,minFilter:LinearFilter,generateMipmaps:false})
  target.texture.name='WateryJS submerged terrain'
  const x=(maxX-minX)/2, z=(maxZ-minZ)/2
  const camera=new OrthographicCamera(-x,x,z,-z,0.05,depth+0.05)
  camera.position.set(minX+x,level+0.05,minZ+z)
  camera.up.set(0,0,-1)
  camera.lookAt(minX+x,level-1,minZ+z)
  let disposed=false
  const survey={target,minX,minZ,maxX,maxZ,level,depth,
    capture(scene) {
      if (disposed) throw new Error('Bed survey disposed')
      const previous=renderer.getRenderTarget()
      const face=renderer.getActiveCubeFace?.() ?? 0, mip=renderer.getActiveMipmapLevel?.() ?? 0
      const clear=renderer.autoClear
      try {
        renderer.autoClear=true
        renderer.setRenderTarget(target)
        renderer.render(scene,camera)
        return survey
      } finally {
        renderer.setRenderTarget(previous,face,mip)
        renderer.autoClear=clear
      }
    },
    dispose() { if (!disposed) target.dispose(); disposed=true }
  }
  return survey
}
