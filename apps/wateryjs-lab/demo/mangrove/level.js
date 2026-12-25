import { headBreath, sampleHead } from '../../src/stone-head.js'
import { area } from './site.js'

// Wave height for everything that lies on the water. The waves are long
// against a root, so one coarse lattice per frame serves all strips, and a
// node is computed when first asked for. The head of the roots is as small
// as they are: pieces next to one take it from lift(), once, and let it
// breathe themselves.
const cell=.52
export function createLevel({water,site,waves}){
  const w=Math.ceil((area.maxX-area.minX)/cell)+2,h=Math.ceil((area.maxZ-area.minZ)/cell)+2,{head}=site.field
  const value=new Float32Array(w*h),stamp=new Uint32Array(w*h)
  const breath=(x,z,t)=>headBreath(x,z,t,head.breath)
  const lift=(x,z)=>waves*sampleHead(head,x,z,0)/breath(x,z,0)
  const own=Float32Array.from(value,(_,k)=>lift(area.minX+k%w*cell,area.minZ+Math.floor(k/w)*cell))
  let t=0,frame=0
  function node(i,j){
    const k=j*w+i
    if(stamp[k]!==frame){
      const x=area.minX+i*cell,z=area.minZ+j*cell
      stamp[k]=frame
      value[k]=water.heightAt(x,z,t)-(own[k]?own[k]*breath(x,z,t):0)
    }
    return value[k]
  }
  return {
    lift,breath,
    begin(seconds){t=seconds;frame++},
    at(x,z){
      const u=Math.max(0,Math.min(w-1.001,(x-area.minX)/cell)),v=Math.max(0,Math.min(h-1.001,(z-area.minZ)/cell))
      const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
      return (node(i,j)*(1-a)+node(i+1,j)*a)*(1-b)+(node(i,j+1)*(1-a)+node(i+1,j+1)*a)*b
    }
  }
}
