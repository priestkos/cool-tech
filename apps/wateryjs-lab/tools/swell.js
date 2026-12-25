import {createOpenSea} from '../src/index.js'

export async function build({r,scene,camera,params,seed,inputs}){
  const n=params.has('n')?Number(params.get('n')):undefined
  const water=await createOpenSea({renderer:r,n,seed,debug:params.get('debug')||'final',
    backend:params.get('fft')||'auto',
    // Clear trade-wind day: deep blue overhead, warm light on the crests.
    optics:{calm:1,horizon:[.50,.73,.90,5.2],zenith:[.07,.25,.58,.34],sunlight:[1,.89,.70]},
    windGain:params.has('flat')?0:1,swellGain:params.has('flat')?0:1})
  scene.add(water.object)
  camera.far=8500;camera.near=.042;camera.fov=52;camera.updateProjectionMatrix()
  const shots={sea:[2.24,-.154,.44],low:[.105,-.017,.97],wind:[5,-.31,-.85],
    high:[20,-.41,.84],wide:[150,-.41,.86],under:[-2.28,.25,.27],up:[-3.1,1.08,-.13]}
  let level=0
  function draw(t,dt,view){
    const shift=params.has('rebase')&&t>3
    const x=shift?-100032:0,z=shift?75001:0
    water.rebase(-x,-z)
    if(params.has('gust'))water.set({wind:.59+.64*(.5-.5*Math.cos(t*.56))})
    water.advance(t)
    level=water.heightAt(x,z)
    const [y,p,h]=shots[view]??shots.sea
    const yaw=h+inputs.yaw,pitch=Math.max(-1.51,Math.min(1.51,p-inputs.pitch))
    const offset=view==='low'?level:view==='cross'?level+.93*Math.cos(t*.91):0
    const height=offset+(view==='cross'?0:y*inputs.zoom)
    camera.position.set(x,height,z)
    camera.lookAt(x-Math.sin(yaw)*Math.cos(pitch),height+Math.sin(pitch),z-Math.cos(yaw)*Math.cos(pitch))
    water.update(camera,t)
    r.render(scene,camera)
  }
  return {water,draw,proof:()=>({study:'swell',value:level,unit:'m',...water.stats}),dispose:water.dispose}
}
