(async () => {
  const output=document.querySelector('#report');
  const report=line=>output.textContent+='\n'+line;
  const check=(value,message)=>{if(!value)throw Error(message);};
  const device=await (await navigator.gpu.requestAdapter()).requestDevice();
  const settings={speed:13,heading:45,fetchKm:35,wavelength:38,automatic:false};
  const solver=await createSolver(device,settings);
  const n=OceanSpectrum.size;
  async function read(buffer){
    const copy=device.createBuffer({size:buffer.size,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
    const encoder=device.createCommandEncoder();
    encoder.copyBufferToBuffer(buffer,0,copy,0,buffer.size);
    device.queue.submit([encoder.finish()]);
    await copy.mapAsync(GPUMapMode.READ);
    const array=new Float32Array(copy.getMappedRange()).slice();
    copy.unmap();copy.destroy();
    return array;
  }
  async function frame(time,dt=0){
    const encoder=device.createCommandEncoder();
    solver.step(encoder,time,dt,1);
    device.queue.submit([encoder.finish()]);
    return read(solver.field);
  }

  // Spectrum checks run on the CPU: band windows partition energy, and spreading integrates to one.
  let windowError=0;
  // The finest band rolls off from 13.2 rad/m to its Nyquist limit, so test below that.
  for(let k=0.01;k<13;k*=1.01){
    let sum=0;
    for(let band=0;band<OceanSpectrum.lengths.length;band++)sum+=OceanSpectrum.bandWindow(band,k);
    windowError=Math.max(windowError,Math.abs(sum-1));
  }
  check(windowError<1e-9,'Cascade windows do not sum to one');
  let spreadError=0;
  for(const s of [0.5,1,2.6,7,14.65]){
    let integral=0;const steps=20000;
    for(let j=0;j<steps;j++){
      const theta=-Math.PI+2*Math.PI*(j+0.5)/steps;
      integral+=OceanSpectrum.spreadingNorm(s)*Math.cos(theta/2)**(2*s)*2*Math.PI/steps;
    }
    spreadError=Math.max(spreadError,Math.abs(integral-1));
  }
  check(spreadError<1e-6,'Directional spreading is not normalized');
  report('PASS • cascade windows sum to one; spreading integrates to one (error '+spreadError.toExponential(1)+')');

  // Exercise both complex lanes and both axes. The other bands are empty.
  const wave=new Float32Array(OceanSpectrum.lengths.length*n*n*4);
  const i=(3*n+5)*4;
  wave[i]=0.7;wave[i+1]=-0.2;wave[i+2]=0.4;wave[i+3]=0.8;
  device.queue.writeBuffer(solver.frequency,0,wave);
  const encoder=device.createCommandEncoder();
  const pass=encoder.beginComputePass();solver.transform(pass);pass.end();
  device.queue.submit([encoder.finish()]);
  const result=await read(solver.spatial);
  let error=0;
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const phase=2*Math.PI*(5*x+3*z)/n;
    for(const lane of [0,2]){
      const re=wave[i+lane],im=wave[i+lane+1];
      const k=4*(z*n+x)+lane;
      error=Math.max(error,Math.abs(result[k]-(re*Math.cos(phase)-im*Math.sin(phase))),
        Math.abs(result[k+1]-(im*Math.cos(phase)+re*Math.sin(phase))));
    }
  }
  check(error<0.00002 && result.slice(4*n*n).every(x=>x===0),'2D Fourier mode or cascade isolation failed');
  report('PASS • 2D transform, both complex lanes; maximum error '+error.toExponential(2));

  async function travel(heading){
    solver.setSeaState({...settings,heading},true);
    const a=await frame(5),b=await frame(5.05);
    let east=0,south=0;
    const at=(x,z)=>a[4*((z+n)%n*n+(x+n)%n)+1];
    for(let z=0;z<n;z++)for(let x=0;x<n;x++){
      const delta=b[4*(z*n+x)+1]-at(x,z);
      east-=delta*(at(x+1,z)-at(x-1,z));south-=delta*(at(x,z+1)-at(x,z-1));
    }
    const angle=heading*Math.PI/180;
    const alignment=(east*Math.sin(angle)-south*Math.cos(angle))/Math.hypot(east,south);
    check(alignment>0.90,'Compass bearing failed at '+heading);
    return a;
  }
  const north=await travel(0);
  for(const heading of [90,180,270])await travel(heading);
  const wrapped=await travel(360);
  for(let i=1;i<north.length;i+=4)check(north[i]===wrapped[i],'360° failed to wrap');
  report('PASS • measured travel agrees with all four bearings; 0° and 360° match');

  solver.setSeaState({...settings,speed:0},true);
  const still=await frame(0);
  check(still.every((x,i)=>i%4===3 || x===0),'Calm-water displacement failed');
  const before=await read(solver.body);
  solver.setSeaState(settings,true);
  for(let i=0;i<10;i++) await frame(4+i/30,1/30);
  const after=await read(solver.body);
  check(after.every(Number.isFinite) && Math.abs(after[0]-before[0])>0.0001,'No buoy heave');
  check(Math.abs(after[1])+Math.abs(after[2])>0.0001,'No buoy tilt');
  report('PASS • calm water is flat; the float heaves and tilts in waves');
  const short=OceanSpectrum.generate({...settings,automatic:true,fetchKm:2}).peakLength;
  const long=OceanSpectrum.generate({...settings,automatic:true,fetchKm:80}).peakLength;
  check(long>short,'Longer fetch did not increase peak wavelength');
  report('PASS • longer fetch increases peak wavelength');
  device.destroy();
})().catch(error=>{document.querySelector('#report').textContent+='\nFAIL • '+error.message;});
