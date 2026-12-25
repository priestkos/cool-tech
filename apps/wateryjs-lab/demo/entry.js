import { dock, inland } from './dock.js'
import { lagoonViews } from './lagoon/rig.js'

const params = new URLSearchParams(location.search)
const request = params.get('study')
const scenes = {
  swell: {label:'Open sea',views:{sea:'Swell',low:'Waterline',wind:'Wind waves',high:'20 m',wide:'150 m',cross:'Dive',under:'Underwater',up:'Look up'},load:()=>import('../tools/swell.js')},
  connected: {label:'Spillway',views:{fall:'Overflow',plan:'Overview',lower:'Lower pool',above:'Inlet',dive:'Dive'},load:()=>import('../tools/connected.js')},
  freeze: {label:'Ice edge',views:{step:'Footstep',edge:'Fracture',top:'Overhead',crystal:'In the ice',below:'Under ice',lake:'Freeze & thaw'},load:()=>import('./ice/study.js')},
  icicles: {label:'Icicles',views:{wall:'Rock wall',tip:'Dripping tip',behind:'From behind'},load:()=>import('./icicles/study.js')},
  glacier: {label:'Glacier',views:{front:'Front',far:'Bay',calve:'Calving',berg:'Iceberg'},load:()=>import('./glacier/study.js')},
  pack: {label:'Pack ice',views:{edge:'Ice edge',leads:'Leads',below:'Under the pack'},load:()=>import('./pack/study.js')},
  skiff: {label:'Skiff',views:{chase:'Chase',high:'Bank',top:'Overhead',stern:'Stern'},load:()=>import('./skiff/study.js')},
  offshore: {label:'Workboat',views:{beam:'Broadside',bow:'Bow wave',ahead:'Head-on',water:'Waterline'},load:()=>import('./offshore/study.js')},
  swash: {label:'Beach',views:{cove:'Cove',macro:'Foam edge',profile:'Shallows',reef:'Reef lagoon'},load:()=>import('./swash/study.js')},
  lagoon: {label:'Lagoon',views:lagoonViews,load:()=>import('./lagoon/study.js')},
  mangrove: {label:'Mangroves',views:{edge:'Root belt',roots:'Between roots',above:'From above'},load:()=>import('./mangrove/study.js')}
}
if (Object.hasOwn(scenes,request)) {
  dock(request)
  try {
    const [host,scene] = await Promise.all([import('./water-lab.js'),scenes[request].load()])
    await host.open(scene.build,scenes[request])
  } catch (e) {
    window.failure = String(e?.message || e)
    document.getElementById('status').textContent = window.failure
    console.error(e)
  }
} else {
  const scene=inland.includes(params.get('scene'))?params.get('scene'):'creek'
  const view=params.get('view')
  const frozen=scene==='falls' && (request==='frost' || params.has('freeze'))
  dock(frozen?'frost':scene==='lake' && view==='snell'?'snell':scene==='shore' && view==='ride'?'ride':scene,{primary:true})
  const { open } = await import('./main.js')
  await open()
}
