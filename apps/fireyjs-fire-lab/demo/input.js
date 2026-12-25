import { Raycaster, Vector2 } from 'three'
import { clamp } from '../src/math.js'

const keys={
  Space:'play',ArrowLeft:'prev',ArrowRight:'next',KeyH:'hide',KeyR:'restart',KeyE:'toggle',
  KeyI:'settings',KeyG:'scene',KeyS:'shot',KeyM:'sound',KeyF:'screen',Escape:'close'
}
export function attachInput(canvas,ui,api,get){
  const pointers=new Map(),ray=new Raycaster(),cursor=new Vector2()
  const abort=new AbortController(), {signal}=abort
  let prevSpan=0, moved=false
  function span(){
    const [a,b]=pointers.values()
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
  }
  function zoom(factor){
    const {orbit}=get().study
    orbit.zoom=clamp(orbit.zoom*factor,.27,2.4)
    api.invalidate()
  }
  function place(e,press){
    const {study,state}=get()
    if(document.getElementById('lab').classList.contains('immersive')){api.action('hide');return}
    const {effect,camera}=study
    if(!effect.surface)return
    cursor.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight)
    ray.setFromCamera(cursor,camera)
    const hit=ray.intersectObject(effect.surface,false)[0]
    if(!hit)return
    const {x,z}=hit.point, {front}=effect
    if(Math.abs(x)>front.cellSize*front.columns/2 || Math.abs(z)>front.cellSize*front.rows/2)return
    const hold=press.touch&&e.timeStamp-press.start>=460
    if(e.shiftKey||hold)effect.quench(x,z,front.cellSize*2.15,1)
    else if(effect.ignite(x,z,front.cellSize*1.07)){
      state.lit=true;state.ended=false
      delete state.offAt
      ui.transport()
    }else ui.feedback(ui.txt('Kein Brennstoff an dieser Stelle','No fuel at this spot'),1400)
    api.invalidate()
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||!get().study)return
    ui.close(false)
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,start:e.timeStamp,touch:e.pointerType==='touch'||e.pointerType==='pen'})
    moved=pointers.size>1
    if(moved)prevSpan=span()
  },{signal})
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId)
    if(!p||!get().study)return
    const x=e.clientX-p.x,y=e.clientY-p.y
    if(!moved&&Math.hypot(x,y)<(p.touch?9:3))return
    p.x=e.clientX;p.y=e.clientY;moved=true
    if(pointers.size>1){
      const size=span()
      zoom(prevSpan/size);prevSpan=size
    }else{
      const {orbit}=get().study
      if(e.shiftKey)orbit.pan=clamp(orbit.pan+y/innerHeight,-.48,.5)
      else{
        orbit.yaw-=x/Math.max(260,innerWidth)*4.4
        orbit.pitch=clamp(orbit.pitch+y/innerHeight*2.43,-1.36,1.5)
      }
      api.invalidate()
    }
  },{signal})
  canvas.addEventListener('pointerup',e=>{
    const press=pointers.get(e.pointerId)
    if(!moved&&press)place(e,press)
    pointers.delete(e.pointerId)
  },{signal})
  canvas.addEventListener('pointercancel',e=>pointers.delete(e.pointerId),{signal})
  canvas.addEventListener('contextmenu',e=>{
    if(get().study?.effect.surface&&[...pointers.values()].some(p=>p.touch))e.preventDefault()
  },{signal})
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    if(get().study)zoom(Math.exp(clamp(e.deltaY*.00082,-.32,.32)))
  },{passive:false,signal})
  canvas.addEventListener('dblclick',()=>api.change('view','design'),{signal})
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||!get().study||canvas.parentElement?.inert)return
    const input=e.target.matches('input,select,textarea')
    if(e.target.id==='thermal'&&['KeyE','Digit0','Numpad0'].includes(e.code)){
      e.preventDefault()
      if(!e.repeat){
        if(e.code==='KeyE')ui.action('toggle')
        else api.change('thermal',0)
      }
      return
    }
    if(e.code!=='Escape'&&(input||e.code==='Space'&&e.target.matches('button:focus-visible')&&e.target.id!=='play'))return
    const key=keys[e.code]
    if(!key)return
    e.preventDefault()
    if(e.repeat)return
    if(key==='close'&&!ui.panel&&document.getElementById('lab').classList.contains('immersive'))api.action('hide')
    else ui.action(key)
  },{signal})
  return ()=>abort.abort()
}
