import { createFire } from './fire.js'
import { prepareCarbon } from './charcoal.js'
import { workshop, prepareMetal } from './workshop.js'
import { batchRigid } from './batch.js'
import { prepareChimney, candle, match, igniter, oilLamp, lighter } from './wicks.js'
import { firewood, torch, brazier, barrel, stove, gasRange, burner } from './hearths.js'
import { dragon, magic, wall } from './fantasy.js'
import { createThermalBody } from './thermal.js'
import { choice, clamp, number, smooth } from './math.js'

const builders = {
  campfire:firewood, embers:firewood, torch, sconce:torch, barrel, brazier, stove, gas:gasRange, balloon:burner,
  candle, lamp:oilLamp, match, lighter, spark:igniter, wall, dragon, magic
}
export const fixtureNames = Object.freeze(Object.keys(builders))

/**
 * A complete fixture with a local origin at its base. Burn is optional.
 * A rate of 1 advances one second of thermal time per host second.
 */
export async function createFireFixture({
  preset='campfire', seed=6138, burnRate=0, repeat=false, ...options
}={}) {
  choice(preset,builders,'fixture')
  if (!Number.isInteger(seed)) throw new TypeError('Expected an integer seed')
  number(burnRate,'burnRate',0,40)
  const kit=workshop(seed)
  const object=kit.object
  object.name='FireyJS • fixture • '+preset
  let fire,disposed=false
  try {
    if(['campfire','embers','brazier','stove','barrel'].includes(preset))await prepareCarbon(kit,options.renderer,options.quality)
    if(!['campfire','embers','match'].includes(preset))await prepareMetal(kit)
    if(preset==='lamp')await prepareChimney(kit,options.renderer)
    const assembly=await builders[preset](kit,preset,options.renderer)
    const {mount,animate,combustible,logs,ports,moving=[]}=assembly
    const movingParts=[...moving,mount]
    if(logs)movingParts.push(logs.object)
    if(!['candle','match','spark'].includes(preset))batchRigid(kit,object,movingParts)
    const body=combustible ? createThermalBody({material:combustible,seed,heat:.91,char:combustible==='wood'?.38:0}) : null
    const hot={power:1,cooling:0,oxygen:1},cold={power:0,cooling:.78,oxygen:0}
    const snapshot={},lastFuel=.018
    const wick=preset==='match'||preset==='candle'
    fire=await createFire({preset,seed,ports,repeat,sparkPattern:preset==='spark'?'electrode':'flare',...options})
    mount.add(fire.object)
    const state={time:0,power:1,glow:1,fuel:1,lit:true,thermal:body?.state??null}
    let intensity=options.intensity??1
    let previous=0, extinguished=-Infinity, repeated=-1, lastPower=intensity
    const powerPatch={intensity}
    function consume(until) {
      const dt=(until-previous)*burnRate
      if(!fire.state.lit){body.step(dt,cold);return}
      hot.power=clamp(intensity)
      Object.assign(snapshot,body.state)
      if(body.step(dt,hot).fuel>lastFuel)return
      // Only a step that actually crosses burnout needs refinement. This
      // keeps the smoke and cooling clock the same after a long seek.
      let lo=0,hi=dt
      for(let j=0;j<30&&hi-lo>.0001;j++){
        const mid=(lo+hi)*.5
        Object.assign(body.state,snapshot)
        if(body.step(mid,hot).fuel>lastFuel)lo=mid
        else hi=mid
      }
      Object.assign(body.state,snapshot)
      body.step(hi,hot)
      extinguished=previous+hi/burnRate
      powerPatch.intensity=lastPower=intensity*(wick?.113:.067)
      fire.set(powerPatch)
      fire.extinguish(extinguished)
      body.step(dt-hi,cold)
    }
    function update(time) {
      if(disposed)return state
      number(time,'time',0)
      if(time<previous)reset()
      if(repeat && preset==='spark' && fire.state.lit) {
        const cycle=Math.floor(time/1.82)
        if(cycle!==repeated){fire.burst(cycle*1.82); repeated=cycle}
      }
      if(body&&burnRate>0&&time>previous)consume(time)
      state.time=previous=time
      state.fuel=body?.state.fuel??1
      // Capillary feed sustains a wick long after the bulk starts shrinking.
      // Starve the tip gradually near the last usable sliver.
      const feed=wick?smooth(lastFuel,.316,state.fuel)**.316:smooth(lastFuel,.58,state.fuel)
      const power=intensity*feed
      if (lastPower!==power) {
        powerPatch.intensity=lastPower=power
        fire.set(powerPatch)
      }
      fire.update(time)
      state.power=fire.state.power
      state.lit=fire.state.lit
      const char=combustible==='wood'
      const cooling=state.lit?0:Math.exp(-(time-extinguished)*(wick?1.86:char?.67:2.4))
      const retained=char?.82*smooth(.001,.14,state.fuel):combustible?feed:0
      const embers=char&&!wick&&state.lit?smooth(.002,.124,state.fuel)*.76:0
      state.glow=Math.max(state.power,intensity*Math.max(embers,cooling*retained))
      if(logs)kit.carbon.respond(fire.state,logs.radius,ports?.[0]?.width??fire.profile.width)
      animate?.(time,state.power,state.fuel,state.glow,fire.state.palette,fire.state)
      if(logs)state.settled=logs.settled
      return state
    }
    function set(changes) {
      const rate=number(changes.burnRate??burnRate,'burnRate',0,40)
      fire.set(changes)
      burnRate=rate
      if(changes.intensity!==undefined)intensity=lastPower=changes.intensity
    }
    function reset(){
      body?.reset()
      repeated=-1; extinguished=-Infinity; previous=0
      fire.reset()
      return update(0)
    }
    function ignite(){
      if (body && state.fuel<.03) {
        body.reset()
        state.fuel=body.state.fuel
        powerPatch.intensity=lastPower=intensity
        fire.set(powerPatch)
      }
      fire.ignite(previous);state.lit=true
    }
    function extinguish(){
      if(fire.state.lit)extinguished=previous
      fire.extinguish(previous);state.lit=false
    }
    function dispose(){
      if(disposed)return
      disposed=true
      fire.dispose(); kit.dispose()
    }
    update(0)
    return {
      object,fire,state,preset,mount,update,set,ignite,extinguish,reset,dispose,
      get needsFrame() {
        return !disposed && ((repeat && fire.state.lit && intensity>0 && (preset==='spark'||preset==='dragon'||preset==='balloon')) ||
          fire.needsFrame || (!fire.state.lit && state.time-extinguished<(combustible==='wood'&&preset!=='match'?9:2.4)))
      }
    }
  } catch(e) { fire?.dispose(); kit.dispose(); throw e }
}
