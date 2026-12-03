async function createSolver(device, settings) {
  const n = OceanSpectrum.size;
  const bands = OceanSpectrum.lengths.length;
  if (bands > 4) throw Error('At most four cascades fit the frame parameters');
  const bytes = bands*n*n*16;
  const foamBytes = bands*n*n*4;
  const storage = GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC;
  const buffer = (label,size,usage=storage) => device.createBuffer({label,size,usage});
  const params = buffer('frame parameters',64,GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST);
  const desired = buffer('requested wind spectrum',bytes);
  const modes = buffer('current wind spectrum',bytes);
  const frequency = buffer('height and horizontal spectra',bytes);
  const scratch = buffer('row transform',bytes);
  const spatial = buffer('spatial displacement',bytes);
  const field = buffer('surface displacement and persistent foam',bytes);
  const foamA = buffer('foam history A',foamBytes);
  const foamB = buffer('foam history B',foamBytes);
  const body = buffer('buoy and barge pose and velocity',64);
  const emitters = buffer('barge splash impact probes',16*32);
  const particles = buffer('ballistic splash particles',OceanCompute.splashCount*32);
  const zeroFoam = new Float32Array(bands*n*n);
  const zeroParticles = new Float32Array(OceanCompute.splashCount*8);
  device.queue.writeBuffer(particles,0,zeroParticles);

  // Surface normal (xyz) and persistent foam (w) for each cascade, with a full mip chain.
  const levels = Math.log2(n) + 1;
  const detail = device.createTexture({label:'surface normal and foam',size:[n,n,bands],
    format:'rgba16float',mipLevelCount:levels,
    usage:GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING});
  const level = mip => detail.createView({dimension:'2d-array',baseMipLevel:mip,mipLevelCount:1});

  async function kernel(label,code,entryPoint,bindings,variants=[bindings]) {
    const layout=device.createBindGroupLayout({entries:bindings.map(([entry],binding)=>({
      binding,visibility:GPUShaderStage.COMPUTE,...entry
    }))});
    const module=device.createShaderModule({label,code});
    const pipeline=await device.createComputePipelineAsync({label,
      layout:device.createPipelineLayout({bindGroupLayouts:[layout]}),compute:{module,entryPoint}});
    const groups=variants.map(set=>device.createBindGroup({layout,
      entries:set.map(([,resource],binding)=>({binding,resource}))}));
    return (pass,x,y=1,z=1,variant=0)=>{
      pass.setPipeline(pipeline);pass.setBindGroup(0,groups[variant]);pass.dispatchWorkgroups(x,y,z);
    };
  }
  const uniform=[{buffer:{type:'uniform'}},{buffer:params}];
  const read=b=>[{buffer:{type:'read-only-storage'}},{buffer:b}];
  const write=b=>[{buffer:{type:'storage'}},{buffer:b}];
  const store=view=>[{storageTexture:{access:'write-only',format:'rgba16float',viewDimension:'2d-array'}},view];
  const load=view=>[{texture:{sampleType:'unfilterable-float',viewDimension:'2d-array'}},view];
  const surfaceVariants=[
    [uniform,read(spatial),write(field),store(level(0)),read(foamA),write(foamB)],
    [uniform,read(spatial),write(field),store(level(0)),read(foamB),write(foamA)],
  ];
  const mipChain=Array.from({length:levels-1},(_,i)=>[load(level(i)),store(level(i+1))]);
  const [evolve,rows,columns,surface,downsample,buoy,hullProbes,updateSplashes]=await Promise.all([
    kernel('Evolve',OceanCompute.evolve,'evolve',[uniform,read(desired),write(modes),write(frequency)]),
    kernel('IFFT rows',OceanCompute.rows,'transform',[uniform,read(frequency),write(scratch)]),
    kernel('IFFT columns',OceanCompute.columns,'transform',[uniform,read(scratch),write(spatial)]),
    kernel('Normals and persistent foam',OceanCompute.surface,'surface',surfaceVariants[0],surfaceVariants),
    kernel('Detail mips',OceanCompute.downsample,'downsample',mipChain[0],mipChain),
    kernel('Buoyancy',OceanCompute.buoy,'buoyancy',[uniform,read(field),write(body)]),
    kernel('Barge slam probes',OceanCompute.hullProbes,'hullProbes',[uniform,read(field),read(body),write(emitters)]),
    kernel('Splash particles',OceanCompute.updateSplashes,'updateSplashes',[uniform,read(emitters),write(particles)])
  ]);
  let wind=[0,-1], foamFlip=0;
  function setSeaState(next, initialize=false) {
    const {pairs,peakLength}=OceanSpectrum.generate(next);
    const angle=(next.heading%360)*Math.PI/180;
    wind=[Math.sin(angle),-Math.cos(angle)];
    device.queue.writeBuffer(desired,0,pairs);
    if(initialize){
      device.queue.writeBuffer(modes,0,pairs);
      device.queue.writeBuffer(foamA,0,zeroFoam);
      device.queue.writeBuffer(foamB,0,zeroFoam);
    }
    return peakLength;
  }
  setSeaState(settings,true);
  function transform(pass) {
    rows(pass,n,bands);
    columns(pass,n,bands);
  }
  const lengths=[...OceanSpectrum.lengths,0,0,0].slice(0,4);
  function step(encoder,time,dt,aspect,cameraScale=1,bearing=0,tilt=Math.atan2(16,23),foam=true,island=false,barge=false) {
    device.queue.writeBuffer(params,0,new Float32Array([time,dt,aspect,cameraScale,
      bearing,tilt,...wind,...lengths,foam?1:0,island?1:0,barge?1:0,0]));
    const pass=encoder.beginComputePass();
    evolve(pass,n*n*bands/64);
    transform(pass);
    surface(pass,n*n*bands/64,1,1,foamFlip);
    foamFlip^=1;
    for(let mip=1;mip<levels;mip++){
      const groups=Math.ceil((n>>mip)/8);
      downsample(pass,groups,groups,bands,mip-1);
    }
    buoy(pass,1);
    hullProbes(pass,1);
    updateSplashes(pass,OceanCompute.splashCount/64);
    pass.end();
  }
  return {step,setSeaState,transform,params,frequency,spatial,field,body,particles,detail};
}
