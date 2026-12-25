import { Vector3, MathUtils } from 'three'

// The lens rides a vertical rail in open water. The signed slider spends
// half its travel underwater and most of its precision around the interface.
// While submerged drag rotates the camera about the eye, not a remote pivot.
export function diveRig(camera,orbit,canvas,refresh) {
  const panel=document.querySelector('#dive')
  const slider=panel.querySelector('input'), readout=panel.querySelector('output')
  const hint=document.querySelector('footer small')
  const orbitHint=hint.textContent
  const buttons=[...panel.querySelectorAll('button')]
  const anchor=new Vector3(), eye=new Vector3(), direction=new Vector3(), forward=new Vector3()
  const clamp=MathUtils.clamp
  let enabled=false, active=false, lake=false, hold, dragDistance=0
  let metres=0, aim=0, low=-.18, high=1, pitch=0,yaw=0,desiredPitch=0,desiredYaw=0
  let blend=1, last=0, mounted=false, look=false, siteView=''
  const toHeight=k=>k*(.11+k*k*((k>0?high:-low)-.11))
  function sliderFor(h) {
    let a=-1,b=1
    for(let i=0;i<16;i++){
      const m=(a+b)*.5
      if(toHeight(m)<h)a=m
      else b=m
    }
    return Math.round((a+b)*500)
  }
  function display(h) {
    const cm=Math.round(h*100)
    const s=(cm>0?'+':'')+cm+' cm'
    if(readout.textContent!==s || !slider.hasAttribute('aria-valuetext')){
      readout.textContent=s
      slider.setAttribute('aria-valuetext',s+' relative to water level')
    }
  }
  function attach() {
    if(active)return
    active=true
    hint.textContent="Drag to look  ·  Scroll to dive or rise  ·  X for the waterline"
    orbit.enabled=false
    eye.copy(camera.position)
    metres=eye.y
    camera.getWorldDirection(direction)
    pitch=desiredPitch=Math.asin(clamp(direction.y,-1,1))
    yaw=desiredYaw=Math.atan2(direction.x,-direction.z)
    blend=0
    last=performance.now()
  }
  function move(destination) {
    if(siteView===destination)return
    siteView=destination
    eye.copy(camera.position)
    blend=0
    if(destination==='eddy')anchor.set(.415,0,camera.aspect<.85?.46:.205)
    else if(destination==='bank')anchor.set(lake?3.81:-.4,0,lake?2.54:.07)
    else anchor.set(lake?2.54:.08,0,lake?2.35:1.04)
  }
  function mark(name) {
    for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.dive===name))
  }
  function set(h,tilt,turn=0) {
    if(!enabled)return
    attach()
    if(tilt==null)mark(null)
    aim=clamp(h,low,high)
    slider.value=sliderFor(aim)
    if(tilt!=null) {
      look=false
      desiredPitch=tilt
      desiredYaw=yaw+Math.atan2(Math.sin(turn-yaw),Math.cos(turn-yaw))
    } else if(!look){
      desiredPitch=aim>0?-.44*aim/high:-.062*aim/low
      desiredYaw=yaw+Math.atan2(-Math.sin(yaw),Math.cos(yaw))
    }
    refresh()
  }
  function holdFrame(){
    if(!enabled)return
    attach()
    aim=metres=clamp(eye.y,low,high)
    look=true
    blend=1
    slider.value=sliderFor(aim)
    refresh()
  }
  function preset(name,instant=false) {
    if(!enabled||!buttons.some(b=>b.dataset.dive===name))return
    attach()
    if(lake&&name==='eddy')return
    move(name==='bank'||name==='eddy'?name:'')
    mark(name)
    if(name==='surface')set(0,.01)
    if(name==='dive')set(low,lake?-.19:-.104)
    if(name==='sky')set(low,lake?.917:1.033)
    if(name==='bank')set(lake?.303:.22,lake?-.244:-.296,lake?.61:-.795)
    if(name==='air')set(high,lake?-.18:-.43)
    if(name==='eddy'){
      // Leave both shoulders and the drifting foam above the controls.
      const narrow=camera.aspect<.85
      set(1.09,narrow?-.676:-.759,narrow?.188:.302)
    }
    look=!!siteView||name==='sky'
    if(instant){
      blend=1
      metres=aim
      yaw=desiredYaw
      pitch=desiredPitch
    }
  }
  function reset(){
    active=false
    move('')
    mark(null)
    hint.textContent=enabled ? 'Drag to orbit  ·  Tap water to splash  ·  D to dive' : orbitHint
    look=false
    hold=null
    orbit.enabled=true
    slider.value=1000
    display(high)
  }
  function change(name,site,fixed) {
    enabled=!fixed && (name==='creek'||name==='lake')
    panel.hidden=!enabled
    lake=name==='lake'
    panel.querySelector('[data-dive=eddy]').hidden=lake
    anchor.set(lake?2.54:.08,0,lake?2.35:1.04)
    high=lake?.82:1.1
    low=Math.max(lake?-.48:-.205,site.bed(anchor.x,anchor.z)+.094)
    reset()
    mounted=false
  }
  function apply(now) {
    if(!enabled)return false
    mounted=true
    if(!active){
      display(camera.position.y)
      slider.value=sliderFor(camera.position.y)
      return false
    }
    const dt=Math.max(.001,Math.min(.075,(now-last)*.001))
    last=now
    const ease=1-Math.exp(-dt*12.5)
    blend=Math.min(1,blend+dt*1.72)
    const factor=blend*blend*(3-2*blend)
    // Slow the crossing itself to give the moving meniscus room to read.
    const delta=aim-metres
    const speed=.105+Math.min(1.38,Math.abs(metres)*3.2)
    metres+=clamp(delta*ease,-speed*dt,speed*dt)
    yaw+=(desiredYaw-yaw)*ease
    pitch+=(desiredPitch-pitch)*ease
    if(Math.abs(metres-aim)<.00004)metres=aim
    if(Math.abs(yaw-desiredYaw)<.0001)yaw=desiredYaw
    if(Math.abs(pitch-desiredPitch)<.0001)pitch=desiredPitch
    camera.position.lerpVectors(eye,anchor,factor)
    camera.position.y=metres
    forward.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
    orbit.target.copy(camera.position).add(forward)
    camera.lookAt(orbit.target)
    display(metres)
    return blend<1||metres!==aim||yaw!==desiredYaw||pitch!==desiredPitch
  }
  for(const button of buttons)button.onclick=()=>preset(button.dataset.dive)
  slider.oninput=()=>set(toHeight(Number(slider.value)/1000))
  canvas.addEventListener('wheel',e=>{
    if(!active||!enabled)return
    e.preventDefault()
    const value=Number(slider.value)-clamp(e.deltaY*(e.deltaMode===1?19:1),-180,180)*.94
    set(toHeight(clamp(value/1000,-1,1)))
  },{passive:false})
  canvas.addEventListener('pointerdown',e=>{
    if(!active||!e.isPrimary)return
    canvas.setPointerCapture(e.pointerId)
    hold={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId}
    dragDistance=0
  })
  canvas.addEventListener('pointermove',e=>{
    if(!hold || hold.id!==e.pointerId)return
    dragDistance=Math.hypot(e.clientX-hold.x,e.clientY-hold.y)
    if(dragDistance<3)return
    mark(null)
    look=true
    desiredYaw=hold.yaw-(e.clientX-hold.x)*.0042
    desiredPitch=clamp(hold.pitch+(e.clientY-hold.y)*.0042,-1.47,1.54)
    refresh()
  })
  const end=()=>{hold=null}
  canvas.addEventListener('pointerup',end)
  canvas.addEventListener('pointercancel',end)
  window.addEventListener('keydown',e=>{
    if(!enabled||!mounted||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select,textarea'))return
    if(e.code==='KeyD'&&!e.repeat)preset(active&&aim<0?'air':'dive')
    if(e.code==='KeyX')preset('surface')
    if(e.code==='ArrowUp'||e.code==='ArrowDown'){
      e.preventDefault()
      set(toHeight(clamp((Number(slider.value)+(e.code==='ArrowUp'?38:-38))/1000,-1,1)))
    }
  })
  return {change,reset,apply,preset,holdFrame,get active(){return active}}
}
