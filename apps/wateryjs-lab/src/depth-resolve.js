import { DepthTexture, Mesh, PlaneGeometry, RedFormat, RenderTarget, Scene } from 'three'

// One plain depth value for each pixel of a multisampled scene. The colour
// attachment is the smallest format: the pass only writes depth.
export function createDepthResolve(native, map) {
  const target = new RenderTarget(1, 1, { format: RedFormat, depthTexture: new DepthTexture(1, 1), generateMipmaps: false })
  target.texture.name = 'WateryJS depth resolve'
  target.depthTexture.name = 'WateryJS opaque depth, one sample'
  const scene = new Scene(), quad = new Mesh(new PlaneGeometry(2, 2), native.createDepthPass(map))
  quad.frustumCulled = false
  scene.add(quad)
  return {
    texture: target.depthTexture,
    render(renderer, camera, width, height) {
      target.setSize(width, height)
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
    },
    dispose() { quad.geometry.dispose(); quad.material.dispose(); target.dispose() }
  }
}
