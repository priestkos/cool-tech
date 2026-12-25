import { createFireSound, prepareFireSound } from '../src/sound.js'
import { clamp } from '../src/math.js'
import { firePresets } from '../src/presets.js'

const special={
  lava:'lava',magma:'magma',ash:'pyroclastic',cast:'pour',melt:'smelt',
  forging:'forge',temper:'forge'
}

// Cues motivate the movement. A valve still closes after the flame goes
// out, while a candle or a match leaves only a breath.
const cues={
  match:['match',.86,'breath',.42],lighter:['flint',.79,'latch',.66],
  candle:['catch',.36,'breath',.32],lamp:['catch',.29,'breath',.291],
  gas:['valve',.561,'latch',.47],balloon:['valve',.69,'latch',.57],
  lava:['catch',.18,'quench',.98],magma:['catch',.22,'quench',.72],
  torch:['catch',.47,'quench',.44],sconce:['catch',.44,'quench',.44],
  campfire:['catch',.71,'quench',.92],brazier:['catch',.67,'quench',.84],
  barrel:['catch',.72,'quench',.81],embers:['catch',.31,'quench',.59],
  stove:['catch',.62,'quench',.45],wall:['catch',.91,'quench',.84]
}

export function soundFor(id){
  return firePresets[id]?.sound??(Object.hasOwn(special,id)?special[id]:'wood')
}

// The context belongs to the interactive page, never the imported effect.
// The user gesture is the only way to create it.
export function makeTrack(){
  let context,voice,voiceSeed,alive=true,previous=-1,lastFrame=-1,lastStrike=-1,lastScene,lastCrack,lastFall=-Infinity,lastSupport=0
  // A hard AudioContext suspension can cut a loud waveform in half.
  // Fade on the audio clock first, then let the graph sleep. Rapid mute
  // toggles cancel the scheduled sleep without replacing the live voice.
  let gate,open=false,pending=0,fadeEnd=0
  function fade(to,duration){
    const t=context.currentTime,p=gate.gain
    // A held ramp is only anchored if it was still in progress.
    // Once settled, start the next ramp here, never at the old endpoint.
    if(t<fadeEnd&&p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(t)
    else {
      const current=t<fadeEnd?p.value:(open?1:0)
      p.cancelScheduledValues(t)
      p.setValueAtTime(current,t)
    }
    fadeEnd=t+duration
    p.linearRampToValueAtTime(to,fadeEnd)
  }
  function wake(){
    if(open)return
    clearTimeout(pending);pending=0
    fade(1,.008)
    open=true
    if(context.state==='suspended')context.resume()
  }
  function quiet(){
    if(!context||!alive||pending)return
    const delay=open?.018:0
    if(open)fade(0,delay)
    open=false
    if(context.state!=='running')return
    const silence=context.currentTime+delay+.007
    let checks=0
    function suspend(){
      pending=0
      if(!alive||open||context.state!=='running')return
      if(context.currentTime<silence&&++checks<8){
        pending=setTimeout(suspend,18)
        return
      }
      Promise.resolve(context.suspend()).then(()=>{
        if(alive&&open&&context.state==='suspended')context.resume()
      })
    }
    pending=setTimeout(suspend,Math.ceil(delay*1000)+19)
  }
  function cue(study,state,lit=state.lit){
    if(!voice||!state.audio||state.paused||document.hidden||!alive)return
    const event=cues[study.entry.id]
    if(event)voice.burst(event[lit?1:3],study.entry.id==='gas'?-.28:0,event[lit?0:2])
  }
  function controls(study,state) {
    const {entry,effect,orbit}=study
    const {id}=entry
    const {power,glow,progress,energy,centerX,centerZ}=effect.state
    const fire=effect.fire?.state
    let level=clamp(Math.max(power,(glow??0)*.62))
    let source=0,drive=fire?.radiance??1
    if(id==='spark')level=0
    if(id==='temper')level*=.129
    if(id==='stove')level*=.89
    if(id==='torch'||id==='sconce')level*=.734
    if(id==='barrel')level*=.841
    if(id==='forging')level*=.52
    if(id==='weld'){
      level*=effect.state.arc??1
      drive=effect.state.radiance??1
      source=(progress-.5)*.753
    }
    if(id==='cast'){
      const flow=effect.state.flow??0
      level*=(progress>=.99?.138:.223)+.711*flow
      drive=.71+.368*flow
      source=-.23+.307*progress
    }
    if(id==='melt')level*=.52+.374*progress
    if(id==='magma'||id==='lava'){
      drive=effect.state.radiance
      level*=.69+.31*effect.state.liquid
      if(id==='magma')level*=.734+.248*effect.state.upwelling
    }
    if(id==='ash')level*=.328+.672*clamp(progress*1.41)
    if(fire?.valve!=null){
      level=clamp(.73*fire.valve+.27*level)
      if(id==='dragon')drive=.38+.82*level
    }
    if(id==='gas')level*=.7+.3*drive
    if(state.area){
      // A single ignition has a small acoustic footprint. As it spreads,
      // move the pressure towards the active edge in the listener's frame.
      const distance=entry.shot[3]
      source=(centerX*Math.cos(orbit.yaw)-centerZ*Math.sin(orbit.yaw))*1.41/distance
      const extent=clamp(Math.log1p(energy)/4.2)
      level*=.21+.79*extent
      drive=.71+.482*extent
    }
    const balance=Math.sin(orbit.yaw-entry.shot[4])*.092+source
    const scale=state.engine?(id==='hall'?.58:.426):entry.group===0?.97:id==='dragon'?.545:.744
    return {
      gain:clamp(state.volumeGain*scale*(.664+.336*drive)),intensity:level,drive:clamp(drive,0,2),
      wind:state.engine?0:Math.min(.8,Math.abs(state.wind)/8),
      pan:clamp(balance-(state.engine?.18:0),-.76,.76),
      distance:Math.max(0,orbit.zoom-.63)*13
    }
  }
  function sync(study,state,forced=false){
    if(!context||!state.audio||!alive)return
    if(state.paused||document.hidden){quiet();return}
    const id=study.entry.id
    const t=state.seconds
    const fracture=study.effect.fire?.state.fracture
    const reset=study!==lastScene||t<lastFrame||t-lastFrame>.45
    if(reset){
      if(study!==lastScene){
        voice?.dispose(true)
        voice=null
      }else voice?.clearBursts()
      lastStrike=-1;lastCrack=fracture?.slot;lastFall=-Infinity
      lastScene=study
    }
    wake()
    const split=fracture&&fracture.slot!==lastCrack&&t-fracture.time<.14&&id!=='forge'
    lastCrack=fracture?.slot
    // Listen to the spark emitter's actual event. The anvil continues
    // ringing after the billet has reached its final thickness.
    const strike=study.effect.fire?.state.burstAt??-1
    const event=!reset&&strike>=0&&strike!==lastStrike&&t-strike<.17
    lastStrike=strike
    // Test valve edges against the preceding picture, even on frames
    // where the slower control-rate update below is skipped.
    const opens=phase=>Math.floor((t-phase)/5.63)>Math.floor((lastFrame-phase)/5.63)
    if(!reset&&state.lit&&id==='balloon'){
      if(opens(.11))cue(study,state,true)
      if(opens(2.91))cue(study,state,false)
    }
    // A ground impact is independent of the burning fuel. It can arrive
    // just after a quench. Leave room between close neighbouring failures.
    const fall=!reset&&t>lastFrame&&t-lastFall>.73?study.effect.state.failure:null
    const support=study.effect.state.settled??0
    const drops=!reset&&t>lastFrame&&support>lastSupport
    lastSupport=support
    lastFrame=t
    if(!forced&&!reset&&!event&&!split&&!fall&&!drops&&Math.abs(t-previous)<.038)return
    previous=t
    const profile=soundFor(id)
    const v=controls(study,state)
    if(!voice||voiceSeed!==state.seed){
      voice?.dispose();voiceSeed=state.seed
      voice=createFireSound({context,destination:gate,profile,seed:state.seed,...v})
    }else voice.set({profile,...v})
    if(reset&&t<.026&&state.lit&&state.intensity>0&&study.effect.fire?.state.ignitionAge!=null)cue(study,state)
    if((event||(reset&&t<.026&&id==='spark'))&&state.lit&&state.intensity>0){
      if(id==='spark')voice.burst(.78*clamp(state.intensity),0,'spark')
      else if(id==='forging')voice.burst(.96*(study.effect.state.strength??.9),clamp((study.effect.state.contactX??0)*2,-.4,.4))
    }
    if(drops&&state.lit){
      const side=support===1?-.324:.375
      voice.burst(id==='embers'?.131:.289,-side*Math.sin(study.orbit.yaw),'collapse')
    }
    if(fall){
      lastFall=t
      const {x,z,strength}=fall,{yaw}=study.orbit
      const depth=x*Math.sin(yaw)+z*Math.cos(yaw)
      const horizontal=x*Math.cos(yaw)-z*Math.sin(yaw)
      const space=Math.max(9,study.entry.shot[3]*study.orbit.zoom-depth)
      const level=strength*clamp(24/space,.31,.89)
      voice.burst(level,clamp(1.83*horizontal/space-v.pan,-.88,.88),'collapse')
    }
    if(split&&state.lit&&state.intensity>0){
      const yaw=study.orbit.yaw
      const x=fracture.x*Math.cos(yaw)-fracture.z*Math.sin(yaw)
      voice.burst(fracture.strength*.519,clamp(x*1.65,-.87,.87))
    }
  }
  async function toggle(study,state){
    if(state.audio){
      state.audio=false
      quiet()
    }else{
      if(!context){
        context=new AudioContext()
        gate=context.createGain()
        gate.gain.value=0
        gate.connect(context.destination)
      }
      await Promise.all([context.resume(),prepareFireSound(context)])
      if(!alive)return
      state.audio=true
      sync(study,state,true)
    }
  }
  return {toggle,sync,quiet,
    get streaming(){return !!voice?.streaming},
    cue,
    dispose(){alive=false;clearTimeout(pending);voice?.dispose(true);gate?.disconnect();context?.close()}
  }
}
