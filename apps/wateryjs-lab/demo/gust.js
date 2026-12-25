import {createWaterWeather} from '../src/index.js'

export function gustStudy(scene,water,{site}){
  const source=t=>{
    const f=t%18,angle=Math.PI*.5*unit((f-5.3)/1.44)
    const wind=unit((f-1.42)/.76)*(1-unit((f-9.78)/1.07))
    const rain=unit((f-6.28)/2.52)*(1-unit((f-10.23)/.25))
    return {wind:.045+.89*wind,windX:Math.sin(angle),windZ:Math.cos(angle),gust:.87*wind,rain,cloud:.62*rain}
  }
  const field=createWaterWeather({minX:-7,maxX:7,minZ:-10,maxZ:6,depthAt:(x,z)=>-site.bed(x,z),source,seed:site.seed})
  water.set({weatherField:field})
  return {
    shot:view=>site.lake?(view==='low'?[1.95,.056,2.1,1.08,.037,-.76]:[2.62,1.19,3.54,.76,-.04,-.29]):null,
    proof(){
      const open=field.sample(0,0),edge=field.sample(2.58,2.14)
      return {study:'gust',value:open.short,unit:'wind',open,edge}
    },
    dispose(){water.set({weatherField:null});field.dispose()}
  }
}
function unit(x){return Math.max(0,Math.min(1,x))}
