(async () => {
  const canvas=document.querySelector('canvas');
  const form=document.querySelector('form');
  const status=document.querySelector('#status');
  const inputs=form.elements;
  // ?hide=barge,island starts with those Show toggles off (for embedded demos).
  for(const id of (new URLSearchParams(location.search).get('hide')||'').split(','))
    if(['foam','buoy','barge','island'].includes(id))inputs[id].checked=false;
  let engine, changed=true, active=true;
  function values(){
    return {speed:inputs.wind.valueAsNumber, heading:inputs.heading.valueAsNumber,
      wavelength:lengthSlider.valueAsNumber,
      automatic:inputs.automatic.checked,fetchKm:inputs.fetch.valueAsNumber};
  }
  const lengthSlider=document.querySelector('#length');
  const distanceSlider=document.querySelector('#distance');
  const compass=['N','NE','E','SE','S','SW','W','NW'];
  const radians=Math.PI/180;
  // Default view: 16 m up and 23 m back from the focus point.
  const baseDistance=Math.hypot(16,23);
  const initialTilt=Math.atan2(16,23)/radians;
  const minScale=0.2, maxScale=8;
  let bearing=0, tilt=initialTilt, cameraScale=1;
  const pointers=new Map();
  let pinchSpan=null;
  function display(id,text){
    form.querySelector('output[for="'+id+'"]').value=text;
    document.getElementById(id).setAttribute('aria-valuetext',text);
  }
  function orient(degrees,elevation){
    bearing=((degrees%360)+360)%360;
    tilt=Math.max(27,Math.min(82,elevation));
    const rounded=Math.round(bearing)%360;
    document.querySelector('#view-bearing').textContent='View '+rounded+'° '+compass[Math.round(rounded/45)%8];
  }
  function setScale(scale){
    cameraScale=Math.max(minScale,Math.min(maxScale,scale));
    distanceSlider.value=String(Math.log(cameraScale));
    const meters=baseDistance*cameraScale;
    display('distance',(meters<10?meters.toFixed(1):Math.round(meters))+' m');
  }
  function span(){
    const [a,b]=[...pointers.values()];
    return Math.hypot(b.x-a.x,b.y-a.y);
  }
  canvas.addEventListener('pointerdown',event=>{
    if(event.pointerType==='mouse' && event.button!==0)return;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    pinchSpan=pointers.size===2?span():null;
  });
  canvas.addEventListener('pointermove',event=>{
    const prev=pointers.get(event.pointerId);
    if(!prev)return;
    const dx=event.clientX-prev.x, dy=event.clientY-prev.y;
    prev.x=event.clientX; prev.y=event.clientY;
    if(pointers.size===1){
      orient(bearing-dx*0.3,tilt+dy*0.2);
    }else if(pointers.size===2){
      const next=span();
      if(pinchSpan && next>0) setScale(cameraScale*(pinchSpan/next));
      pinchSpan=next;
    }
  });
  function release(event){
    pointers.delete(event.pointerId);
    pinchSpan=pointers.size===2?span():null;
  }
  canvas.addEventListener('pointerup',release);
  canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('lostpointercapture',release);
  canvas.addEventListener('keydown',event=>{
    switch(event.key){
      case 'ArrowLeft': orient(bearing-5,tilt); break;
      case 'ArrowRight': orient(bearing+5,tilt); break;
      case 'ArrowUp': orient(bearing,tilt+5); break;
      case 'ArrowDown': orient(bearing,tilt-5); break;
      case '+': case '=': setScale(cameraScale/1.15); break;
      case '-': case '_': setScale(cameraScale*1.15); break;
      case 'Home': orient(0,initialTilt); setScale(1); break;
      default: return;
    }
    event.preventDefault();
  });
  function showControls(){
    const s=values(), degree=s.heading%360;
    display('wind',s.speed+' m/s');
    display('heading',degree+'° '+compass[Math.round(degree/45)%8]);
    if(!s.automatic)display('length',s.wavelength+' m');
    display('fetch',s.fetchKm+' km');
    lengthSlider.disabled=s.automatic;
    document.querySelector('#fetch-row').hidden=!s.automatic;
  }
  form.addEventListener('input',event=>{
    if(event.target===distanceSlider)return;
    const toggle=event.target.id;
    if(toggle!=='foam' && toggle!=='buoy' && toggle!=='barge' && toggle!=='island')changed=true;
    showControls();
  });
  showControls();
  distanceSlider.addEventListener('input',()=>setScale(Math.exp(distanceSlider.valueAsNumber)));
  canvas.addEventListener('wheel',event=>{
    event.preventDefault();
    const unit=event.deltaMode===1?16:event.deltaMode===2?canvas.clientHeight:1;
    const delta=Math.max(-300,Math.min(300,event.deltaY*unit));
    const gain=event.ctrlKey?0.008:0.0025;
    setScale(cameraScale*Math.exp(delta*gain));
  },{passive:false});
  setScale(1);
  function fail(message){active=false;status.hidden=false;status.textContent=message;}
  async function createEngine(){
    const forceWebGL=new URLSearchParams(location.search).get('backend')==='webgl2';
    const adapter=forceWebGL?null:await navigator.gpu?.requestAdapter();
    if(adapter){
      const device=await adapter.requestDevice();
      device.addEventListener('uncapturederror',e=>fail(e.error.message));
      device.lost.then(info=>fail('GPU device lost. Reload the page. '+info.message));
      const solver=await createSolver(device,values());
      const draw=await createOceanView(device,canvas,solver);
      return {
        backend:'webgpu',
        setSeaState:s=>solver.setSeaState(s),
        render(time,dt,aspect,scale,yaw,pitch,options){
          const encoder=device.createCommandEncoder();
          solver.step(encoder,time,dt,aspect,scale,yaw,pitch,options.foam,options.island,options.barge);
          draw(encoder,options);
          device.queue.submit([encoder.finish()]);
        }
      };
    }
    return OceanWebGL.create(canvas,values());
  }
  try {
    engine=await createEngine();
    canvas.dataset.backend=engine.backend;
    let previous=null, time=0;
    function frame(now){
      if(!active)return;
      try {
        const dt=previous===null?0:Math.min(0.08,(now-previous)/1000);
        previous=now;time+=dt;
        if(changed){
          const s=values(),peak=engine.setSeaState(s);
          if(s.automatic)display('length',s.speed ? peak.toFixed(1)+' m' : 'Calm');
          changed=false;
        }
        engine.render(time,dt,canvas.clientWidth/Math.max(1,canvas.clientHeight),
          cameraScale,bearing*radians,tilt*radians,{
            foam:inputs.foam.checked,buoy:inputs.buoy.checked,
            barge:inputs.barge.checked,island:inputs.island.checked
          });
        status.hidden=true;requestAnimationFrame(frame);
      }catch(error){fail(error.message);}
    }
    requestAnimationFrame(frame);
  }catch(error){fail(error.message);}
})();
