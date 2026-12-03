async function createOceanView(device, canvas, solver) {
  const context=canvas.getContext('webgpu');
  const format=navigator.gpu.getPreferredCanvasFormat();
  // Render through an sRGB view so shading stays in linear light. Resolve 4x MSAA into the canvas.
  const viewFormat=format+'-srgb';
  const samples=4;
  context.configure({device,format,viewFormats:[viewFormat],alphaMode:'opaque'});
  const shader=device.createShaderModule({label:'Ocean, island, barge, buoy and splashes',code:OceanRender});

  // Upload pre-baked procedural tileable foam texture with its full mip chain.
  const foamSize=256;
  const foamMips=OceanFoam.mipChain(OceanFoam.generate(foamSize),foamSize);
  const foamTex=device.createTexture({label:'procedural foam texture',size:[foamSize,foamSize],
    format:'rgba8unorm',mipLevelCount:foamMips.length,
    usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
  foamMips.forEach(({size,data},mipLevel)=>{
    device.queue.writeTexture({texture:foamTex,mipLevel},data,{bytesPerRow:size*4},[size,size]);
  });

  const both=GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT;
  const layout=device.createBindGroupLayout({entries:[
    {binding:0,visibility:both,buffer:{type:'uniform'}},
    {binding:1,visibility:both,buffer:{type:'read-only-storage'}},
    {binding:2,visibility:both,buffer:{type:'read-only-storage'}},
    {binding:3,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:'float',viewDimension:'2d-array'}},
    {binding:4,visibility:GPUShaderStage.FRAGMENT,sampler:{type:'filtering'}},
    {binding:5,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:'float',viewDimension:'2d'}},
    {binding:6,visibility:GPUShaderStage.VERTEX,buffer:{type:'read-only-storage'}},
  ]});
  const sampler=device.createSampler({addressModeU:'repeat',addressModeV:'repeat',
    magFilter:'linear',minFilter:'linear',mipmapFilter:'linear',maxAnisotropy:8});
  const group=device.createBindGroup({layout,entries:[
    {binding:0,resource:{buffer:solver.params}},
    {binding:1,resource:{buffer:solver.field}},
    {binding:2,resource:{buffer:solver.body}},
    {binding:3,resource:solver.detail.createView({dimension:'2d-array'})},
    {binding:4,resource:sampler},
    {binding:5,resource:foamTex.createView()},
    {binding:6,resource:{buffer:solver.particles}},
  ]});
  const pipelineLayout=device.createPipelineLayout({bindGroupLayouts:[layout]});
  function upload(label,data,usage) {
    const buffer=device.createBuffer({label,size:data.byteLength,usage:usage|GPUBufferUsage.COPY_DST});
    device.queue.writeBuffer(buffer,0,data);
    return buffer;
  }
  async function drawable(mesh,vertex,fragment,instances=1,transparent=false) {
    const vertices=upload(vertex+' vertices',new Float32Array(mesh.vertices),GPUBufferUsage.VERTEX);
    const indices=upload(vertex+' triangles',new Uint32Array(mesh.indices),GPUBufferUsage.INDEX);
    const blend=transparent?{
      color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},
      alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}
    }:undefined;
    const pipeline=await device.createRenderPipelineAsync({layout:pipelineLayout,
      vertex:{module:shader,entryPoint:vertex,buffers:[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:'float32x3'}]}]},
      fragment:{module:shader,entryPoint:fragment,targets:[{format:viewFormat,blend}]},
      primitive:{topology:'triangle-list'},multisample:{count:samples},
      depthStencil:{format:'depth24plus',depthCompare:'less-equal',depthWriteEnabled:!transparent}
    });
    return pass=>{
      pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.setVertexBuffer(0,vertices);pass.setIndexBuffer(indices,'uint32');
      pass.drawIndexed(mesh.indices.length,instances);
    };
  }
  const [water,island,float,barge,splashes]=await Promise.all([
    drawable(OceanMeshes.grid(),'water','seaColor'),
    drawable(OceanMeshes.island(),'islandMesh','islandColor'),
    drawable(OceanMeshes.buoy(),'floatMesh','floatColor'),
    drawable(OceanMeshes.barge(),'bargeMesh','bargeColor'),
    drawable(OceanMeshes.quad(),'splashMesh','splashColor',OceanCompute.splashCount,true)
  ]);
  const toLinear=c=>(c/=255)<=0.04045?c/12.92:((c+0.055)/1.055)**2.4;
  const clearValue={r:toLinear(12),g:toLinear(39),b:toLinear(47),a:1};
  let color, depth;
  function resize() {
    const dpr=Math.min(devicePixelRatio,1.75);
    const width=Math.max(1,Math.round(canvas.clientWidth*dpr));
    const height=Math.max(1,Math.round(canvas.clientHeight*dpr));
    if(depth && canvas.width===width && canvas.height===height)return;
    canvas.width=width;canvas.height=height;
    color?.destroy();depth?.destroy();
    const target=(format)=>device.createTexture({size:[width,height],format,sampleCount:samples,
      usage:GPUTextureUsage.RENDER_ATTACHMENT});
    color=target(viewFormat);
    depth=target('depth24plus');
  }
  return (encoder,options)=>{
    resize();
    const pass=encoder.beginRenderPass({
      colorAttachments:[{view:color.createView(),resolveTarget:context.getCurrentTexture().createView({format:viewFormat}),
        loadOp:'clear',clearValue,storeOp:'discard'}],
      depthStencilAttachment:{view:depth.createView(),depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'}
    });
    if(options.island)island(pass);
    water(pass);
    if(options.buoy)float(pass);
    if(options.barge){barge(pass);splashes(pass);}
    pass.end();
  };
}
