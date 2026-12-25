import {
  DepthTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RenderTarget,
  Scene, ShaderMaterial, Vector4, Matrix4, DoubleSide, MeshBasicMaterial, RedFormat, NoBlending
} from 'three'

// One HDR scene, one output transform. The sampled mip chain carries
// subpixel highlights. Four neighbouring taps smooth the wider bands.
// Full-resolution linear HDR and nearest depth come from the same
// scene pass. The presentation pass consumes both with no temporal history.
// The controls are DOM overlays and never enter the colour pipeline.
const display = `
  vec2 p = uv0;
  // Advect air along the projected source, accounting for the changing
  // footprint as the camera tilts or a nozzle pivots. Never jitter time.
  if(air.z>0.0 && lens.z==0.0){
    float aspect=inverseSize.y/inverseSize.x;
    vec2 screenScale=vec2(aspect,1.0);
    vec2 axis=stem.zw*screenScale;
    vec2 delta=(uv0-stem.xy)*screenScale;
    float f=dot(delta,axis)/max(.00001,dot(axis,axis));
    float size=air.x*(.72+.57*clamp(f,0.0,1.0));
    vec2 tangent=axis/max(.0001,length(axis));
    vec2 normal=vec2(-tangent.y,tangent.x)*plume.w;
    float side=dot(delta,normal)/max(size,.0001);
    float envelope=smoothstep(.03,.31,f)*(1.0-smoothstep(.52,1.07,f))*(1.0-smoothstep(.16,.99,abs(side)));
    if(envelope>.001){
      // Inverse view depth is linear between the projected endpoints.
      // Only bend the light that has travelled through the hot air. A
      // foreground grate or lamp guard stays still as the eye moves.
      float centre=mix(plume.x,plume.y,clamp(f,.0,1.0));
      float obstacle=(1.0-depth*(1.0-focus.x/focus.y))/focus.x;
      float clearance=(centre-obstacle)/max(.00001,plume.z*centre*centre);
      float visible=smoothstep(-.77,.94,clearance);
      float z=air.y*air.w;
      // Faster, finer cells ride within a slow fold. Deform the path
      // across the plume so the background never scrolls as one strip.
      float lift=side*side*.084+f;
      float drift=sin(5.4*side+11.17*lift-3.59*z);
      float fold=cos(9.71*lift-6.46*side-4.1*z+drift*.55);
      float ripple=sin(19.43*lift+9.1*side-6.72*z+.93*fold);
      float wave=sin(46.43*lift-10.83*side-12.14*z+1.93*ripple);
      float bend=sin(36.27*lift+15.78*side-10.19*z+1.72*fold+.51*wave);
      float cells=sin(77.9*lift-20.7*side-17.26*z+2.49*ripple+fold);
      float scale=air.z*envelope*visible*min(.00172,air.x*.0096);
      p=p+((.69*bend+.38*fold+.331*cells)*normal+(.271*ripple+.239*wave)*tangent)*scale/screenScale;
    }
  }
  vec3 base = readFilm(p,0.0);
  // Depth belongs to the opaque receiver. A thin luminous flame has no
  // depth write, so weight the blur down at its energy and silhouette.
  float relative=focus.z*(1.0-depth*(1.0-focus.x/focus.y))/focus.x;
  // A deep translucent cloud covers a wide range of background depths.
  // Limit defocus there to objects between the lens and the focus plane.
  float separation=abs(1.0-relative)*mix(1.0,step(1.0,relative),inverseSize.w);
  float circle=smoothstep(.103,.97,separation)*focus.w;
  if(lens.z==.0 && circle>.00016){
    float size=circle/inverseSize.y;
    float level=clamp(log2(max(.001,size))-.53,.0,lens.w);
    vec2 radius=inverseSize.xy*size*.61;
    vec3 wide=readFilm(p+radius*vec2(.238,.971),level)+readFilm(p+radius*vec2(.996,.087),level);
    wide=wide+readFilm(p+radius*vec2(.382,-.924),level)+readFilm(p+radius*vec2(-.707,-.707),level);
    wide=(wide+readFilm(p+radius*vec2(-.839,.545),level))*.2;
    float center=max(base.r,max(base.g,base.b));
    float blend=smoothstep(.21,1.42,size);
    // Keep an emitter's original energy even when the depth behind it
    // is far away. This blend is monotone across a point's bright edge.
    vec3 clipped=wide/(vec3(1.0)+wide*3.1);
    float keep=smoothstep(.038,.148,center);
    base=mix(base,max(clipped,base*keep),blend);
  }
  vec3 bloom = vec3(0.0);
  float limit = lens.y;
  for (int i=0; i<5; i++) {
    float scale = float(i);
    float mip = min(lens.w, max(.84,scale+1.5+clamp(log2(.00114/inverseSize.y),-.94,.18)));
    vec2 d = inverseSize.xy*exp2(mip)*.846;
    vec3 wide=readFilm(p,mip)*1.95;
    wide=wide+readFilm(p+d*vec2(.302,.953),mip)+readFilm(p+d*vec2(.999,.01),mip);
    wide=wide+readFilm(p+d*vec2(.32,-.947),mip)+readFilm(p+d*vec2(-.81,-.586),mip);
    wide=(wide+readFilm(p+d*vec2(-.808,.589),mip))*.143885;
    float lum = dot(wide,vec3(0.47,0.43,0.1));
    float extraction = smoothstep(limit*0.24, limit*1.48, lum);
    bloom = bloom + wide*extraction*(0.075+scale*0.041);
  }
  vec3 color = base + bloom*lens.x;
  if (lens.z == 1.0) { color = base; }
  if (lens.z == 2.0) { color = bloom; }
  if (lens.z == 3.0) {
    float luminance = dot(base,vec3(0.2126,0.7152,0.0722));
    color = mix(vec3(0.025,0.07,0.21),vec3(0.025,0.91,0.43),smoothstep(0.0,1.0,luminance));
    color = mix(color,vec3(2.0,0.22,0.041),smoothstep(1.0,7.0,luminance));
  }
  if(lens.z==4.0){return vec4(vec3(clamp(relative,.0,1.9)*.5),1.0);}
  if(lens.z==5.0){return vec4(vec3(clamp(circle*69.0,.0,1.0)),1.0);}
  float falloff = 1.0-0.58*dot(p-vec2(0.5),p-vec2(0.5));
  float vignette = mix(falloff,1.0,step(0.5,lens.z));
  vec3 x = max(color*inverseSize.z*vignette, vec3(0.0));
  vec3 film = x * (vec3(1.0) + x*0.064) / (vec3(1.0) + x);
  // Gentle toe keeps the high-frequency speculars out of the shadows.
  film=film*mix(vec3(.82),vec3(1.0),smoothstep(vec3(.0),vec3(.18),film));
  return vec4(min(vec3(1.0),film),1.0);
`
function nativeFilm() {
  const code = display.replace('for (int i=0;', 'for (var i:i32=0;')
    .replace(/\b(float|vec[234])\s+(\w+)\s*=/g,(_,t,v)=>'var '+v+':'+(t==='float'?'f32':t+'f')+' =')
    .replace(/\b(vec[234])\(/g,(_,t)=>t+'f(')
    .replaceAll('float(i)','f32(i)')
    .replaceAll('readFilm(', 'readFilm(imageMap,imageSampler,')
  return 'fn fyLens(uv0:vec2f,lens:vec4f,inverseSize:vec4f,stem:vec4f,air:vec4f,plume:vec4f,focus:vec4f,depth:f32,imageMap:texture_2d<f32>,imageSampler:sampler)->vec4f{\n'+code+
    '}\nfn readFilm(tex:texture_2d<f32>,s:sampler,q:vec2f,m:f32)->vec3f{let rgb=textureSampleLevel(tex,s,q,m).rgb;return select(vec3f(0.),rgb,all(abs(rgb)<vec3f(65504.)));}'
}
export async function makeLens(renderer) {
  const hdr = new RenderTarget(1,1,{
    type:HalfFloatType, minFilter:LinearMipmapLinearFilter, magFilter:LinearFilter,
    generateMipmaps:true, depthBuffer:true, depthTexture:new DepthTexture(1,1), samples:renderer.isWebGPURenderer?4:2
  })
  hdr.texture.name='FireyJS • linear film'
  // The near field uses an opaque depth prepass. Apart from moving
  // hardware and destruction it is constant for a fixed composition.
  const contact = new RenderTarget(1,1,{
    format:RedFormat,depthTexture:new DepthTexture(1,1),generateMipmaps:false
  })
  const depthOnly=new MeshBasicMaterial({side:DoubleSide,colorWrite:false,blending:NoBlending})
  const pose=new Matrix4(),projection=new Matrix4()
  let lastScene,rest
  function occlusion(scene,eye,key,w,h){
    eye.updateWorldMatrix(true,false)
    if(scene===lastScene&&key===rest&&w===contact.width&&h===contact.height&&
      eye.matrixWorld.equals(pose)&&eye.projectionMatrix.equals(projection))return
    const mask=eye.layers.mask,original=scene.overrideMaterial
    try{
      contact.setSize(w,h)
      renderer.setRenderTarget(contact)
      eye.layers.set(27)
      scene.overrideMaterial=depthOnly
      renderer.render(scene,eye)
      rest=key;lastScene=scene
      pose.copy(eye.matrixWorld)
      projection.copy(eye.projectionMatrix)
    }finally{
      eye.layers.mask=mask
      scene.overrideMaterial=original
    }
  }
  const lens = new Vector4(.58,.8,0,6), inverseSize = new Vector4(1,1,1,0)
  const stem=new Vector4(), air=new Vector4(),plume=new Vector4(),focus=new Vector4()
  const screen = new Scene(), camera = new OrthographicCamera(-1,1,1,-1,0,1)
  let material
  if (renderer.isWebGPURenderer) {
    const [{NodeMaterial}, {uv,vec4,positionGeometry,texture,textureLoad,screenCoordinate,sampler,uniform,wgslFn}] =
      await Promise.all([import('three/webgpu'),import('three/tsl')])
    material = new NodeMaterial()
    const img=texture(hdr.texture)
    material.vertexNode=vec4(positionGeometry.xy,.5,1)
    const depth=textureLoad(hdr.depthTexture,screenCoordinate.xy,0).r
    material.fragmentNode=wgslFn(nativeFilm())(uv().flipY(),uniform(lens),uniform(inverseSize),uniform(stem),uniform(air),uniform(plume),uniform(focus),depth,img,sampler(img))
  } else {
    material = new ShaderMaterial({
      uniforms:{depthMap:{value:hdr.depthTexture},focus:{value:focus},imageMap:{value:hdr.texture},lens:{value:lens},inverseSize:{value:inverseSize},stem:{value:stem},air:{value:air},plume:{value:plume}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,.5,1.);}',
      fragmentShader:`
        varying vec2 vUv;
        uniform vec4 lens,inverseSize,stem,air,plume,focus;
        uniform highp sampler2D depthMap;
        uniform sampler2D imageMap;
        // One bad specular in a mip must never black out the rest of the frame.
        vec3 readFilm(vec2 p,float m){
          vec3 rgb=textureLod(imageMap,p,m).rgb;
          return all(lessThan(abs(rgb),vec3(65504.)))?rgb:vec3(0.);
        }
        vec4 fyLens(vec2 uv0){float depth=texture2D(depthMap,uv0).r;`+display+`}
        void main(){
          gl_FragColor=fyLens(vUv);
          #include <colorspace_fragment>
        }`
    })
  }
  material.toneMapped=material.depthTest=material.depthWrite=false
  const screenPlane=new Mesh(new PlaneGeometry(2,2),material)
  screenPlane.frustumCulled=false
  screen.add(screenPlane)
  const metrics={calls:0,triangles:0,bytes:0}
  // Compile against the actual film target while the instrument is
  // painting. A cold wick or burner is invisible until the second frame.
  // Compile its material here so the initial catch stays on the sound cue.
  async function prepare(scene,eye,initial){
    const waiting=[],hiddenMaterials=[]
    scene.traverse(part=>{
      // At rest the pour hides the bath, spatter and a whole steam
      // group. The lighter hides its flint group. The arc hides its
      // material. Prepare them without stepping or presenting the scene.
      if(part.isMesh){
        // Some dynamic tools acquire their normals on first use and
        // share a material with a complete, already visible mesh.
        if(!part.geometry.hasAttribute('normal')&&!part.name.startsWith('FireyJS • '))return
        if(part.material.visible===false){
          hiddenMaterials.push(part.material)
          part.material.visible=true
        }
      }else if(!part.isGroup)return
      if(part.visible)return
      waiting.push([part,part.frustumCulled])
      part.visible=true;part.frustumCulled=false
    })
    if(!initial&&!waiting.length&&!hiddenMaterials.length)return
    const saved=renderer.getRenderTarget()
    try {
      const {width:w,height:h}=renderer.domElement
      hdr.setSize(w,h)
      renderer.setRenderTarget(hdr)
      await renderer.compileAsync(scene,eye)
    } finally {
      renderer.setRenderTarget(saved)
      for(const [part,culled] of waiting){part.visible=false;part.frustumCulled=culled}
      for(const material of hiddenMaterials)material.visible=false
    }
  }
  function render(scene,eye,{strength=.48,exposure=1,mode=0,haze,distance=1,aperture=0,foregroundOnly=false,geometryKey}={}) {
    const {width:w,height:h}=renderer.domElement
    if(hdr.width!==w||hdr.height!==h) hdr.setSize(w,h)
    focus.set(eye.near,eye.far,distance,aperture)
    inverseSize.set(1/w,1/h,exposure,foregroundOnly?1:0)
    if(haze){
      air.set(haze.width,haze.time,haze.power,haze.speed)
      plume.set(haze.invStart,haze.invTip,haze.radius,renderer.isWebGPURenderer?-1:1)
      stem.set(haze.x,haze.y,haze.dx,haze.dy)
    }else air.z=0
    lens.set(strength,.69,mode,Math.max(1,Math.floor(Math.log2(Math.max(w,h)))))
    const saved=renderer.getRenderTarget(),auto=renderer.info.autoReset
    try {
      // Count this image once across the depth, film and display passes.
      renderer.info.autoReset=false
      renderer.info.reset()
      if(geometryKey!==undefined)occlusion(scene,eye,geometryKey,w,h)
      renderer.setRenderTarget(hdr)
      renderer.render(scene,eye)
      renderer.setRenderTarget(saved)
      renderer.render(screen,camera)
      metrics.calls=renderer.info.render.drawCalls ?? renderer.info.render.calls
      metrics.triangles=renderer.info.render.triangles
      metrics.bytes=Math.ceil(w*h*(8*4/3 + 4 + hdr.samples*12)+5*contact.width*contact.height)
    } finally { renderer.info.autoReset=auto;renderer.setRenderTarget(saved) }
    return metrics
  }
  return { hdr, metrics, prepare,render,sceneDepth:contact.depthTexture, dispose() {
    contact.dispose();depthOnly.dispose()
    hdr.dispose()
    screenPlane.geometry.dispose()
    material.dispose()
  } }
}
