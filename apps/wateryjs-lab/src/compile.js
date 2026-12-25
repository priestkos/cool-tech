import { BackSide, DoubleSide, FrontSide, Group, InstancedMesh, Mesh } from 'three'

/**
 * Compile an object for the current render target while frames go on. `scene`
 * holds the lights it will be drawn with. Nothing is drawn. Resolves when its
 * shaders are ready, also when one of them was disposed on the way.
 */
export async function compileAhead(renderer, object, camera, scene = object, target = renderer.getRenderTarget()) {
  const before = [], previous = renderer.getRenderTarget()
  const face = renderer.getActiveCubeFace?.() ?? 0, mip = renderer.getActiveMipmapLevel?.() ?? 0
  // Hidden and distant parts count too. Both flags are read before the first wait.
  object.traverse(o => { before.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false })
  const { depth, stencil } = renderer
  let job
  try {
    // compileAsync() asks the renderer for these two, render() asks the target.
    if (target && renderer.isWebGPURenderer) { renderer.depth = target.depthBuffer; renderer.stencil = target.stencilBuffer }
    renderer.setRenderTarget(target)
    job = renderer.isWebGPURenderer ? renderer.compileAsync(object, camera, scene) : renderer.compile(object, camera, scene)
  } finally {
    renderer.setRenderTarget(previous, face, mip)
    if (renderer.isWebGPURenderer) { renderer.depth = depth; renderer.stencil = stencil }
    for (const [o, visible, culled] of before) { o.visible = visible; o.frustumCulled = culled }
  }
  if (renderer.isWebGPURenderer) return void await job
  // Own poll: compileAsync() throws from a timer after a disposal.
  for (const material of job) for (;;) {
    const programs = renderer.properties.get(material).programs
    if (!programs || [...programs.values()].every(p => p.isReady())) break
    await new Promise(next => setTimeout(next, 20))
  }
}
/**
 * The same for what a mesh draws into the shadow maps of WebGL 2. Only its own
 * displaced depth material matters: the plain one is shared and long compiled.
 */
export async function compileShadow(renderer, object, scene) {
  if (renderer.isWebGPURenderer || !renderer.shadowMap.enabled) return
  let light = null
  scene.traverseVisible(o => { if (o.isDirectionalLight && o.castShadow && o.shadow.map) light ??= o })
  if (!light) return
  const twins = new Group()
  object.traverse(o => {
    const material = o.customDepthMaterial
    if (!o.isMesh || !o.castShadow || !material) return
    const twin = o.isInstancedMesh ? new InstancedMesh(o.geometry, material, 1) : new Mesh(o.geometry, material)
    // Three flips the side of a front-faced caster in its shadow pass.
    material.side = o.material.shadowSide ?? [BackSide, FrontSide, DoubleSide][o.material.side]
    twins.add(twin)
  })
  if (twins.children.length) await compileAhead(renderer, twins, light.shadow.camera, scene, light.shadow.map)
  for (const twin of twins.children) if (twin.isInstancedMesh) twin.dispose()
}
