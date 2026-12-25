import {createRunout} from './runout.js'
import {createSurfGrid} from './surf-grid.js'
import {createWaterSheet} from './sheet.js'
import {createSurfZone} from './surf-zone.js'
import {createEntrainment} from './entrainment.js'

const clamp=x=>Math.min(1,Math.max(0,x))
function ramp(a,b,x){const q=clamp((x-a)/(b-a));return q*q*(3-2*q)}

// Folded shore interface. Cross sections remain monotonic in material
// space. The v derivative in world space may point back towards the sea.
export function createBreaker(options={}) {
  const {width=28,columns=160,rows=192,foam=1}=options
  if(!Number.isFinite(width)||width<=0||![columns,rows].every(n=>Number.isInteger(n)&&n>=2&&n<=1024))
    throw RangeError('Invalid breaker grid')
  const zone=options.zone??createSurfZone(options)
  const {period,length,level,shore}=zone
  const runout=options.runout ? createRunout(zone,{seed:options.seed,...options.runout}):null
  const canGrid=!!zone.grid&&options.accelerate!==false
  function prepareRunout(renderer,signal){return runout?.prepare(canGrid?renderer:null,signal)}
  const wet={}
  const lines=[],states=[],grid=new Float32Array(rows)
  const stats={height:0,turnback:0,foam:0,landward:-Infinity,hitEnergy:0}
  if(runout)Object.defineProperty(stats,'landward',{enumerable:true,get:()=>runout.reach})
  const out={}
  for(let i=0;i<columns;i++) {
    const u=i/(columns-1)-.5
    const x=width*u*(.48+.52*(2*u)**4+6.6*(2*u)**24)
    lines.push(zone.transect(x))
    states.push({})
  }
  for(let j=0;j<rows;j++){
    const v=j/(rows-1)
    const outer=Math.max(0,(.193-v)/.193)
    grid[j]=length*(-.765+(v-.193)*1.24)-136*outer**3
  }
  function advance(data,t){
    runout?.update(t)
    let high=0,turnback=0,total=0,land=-Infinity,power=0
    for(let i=0;i<columns;i++) {
      const line=lines[i],a=zone.prepare(line,t,states[i])
      const taper=1-ramp(.26,.49,Math.abs(line.x)/width)
      let lastZ=0,back=0
      if(a.hitAge<.23)power+=a.old.energy*(1-a.hitAge/.23)*taper
      for(let j=0,k=i*8;j<rows;j++,k+=8*columns) {
        const base=grid[j]+line.edge
        const v=j/(rows-1),pivot=(v-.58)/.19
        let follow=a.front+a.extent*pivot*(.75+.25*pivot*pivot)
        if(v<.39){
          const first=line.edge-.765*length
          follow=first+(a.front-a.extent-first)*((v-.193)/.197)-136*Math.max(0,(.193-v)/.193)**3
        }
        if(v>.77){
          const last=line.edge+(.807*1.24-.765)*length
          follow=(a.front+a.extent)+(last-a.front-a.extent)*((v-.77)/.23)
        }
        const s=base+(follow-base)*a.focus
        zone.point(a,s,out)
        if(runout&&out.z>runout.box[1]){
          runout.sample(out.x,out.z,wet)
          out.y+=(wet.height-out.y)*wet.weight
          out.foam+=(Math.min(1,wet.foam*.84)*(out.torn??1)-out.foam)*wet.weight
        }
        const y=out.y,z=out.z
        if(j>0&&z<lastZ)back+=lastZ-z
        data[k]=line.x;data[k+1]=y;data[k+2]=z
        data[k+3]=out.foam
        data[k+4]=.7+.1*(out.chart??s-shore)
        data[k+5]=1
        lastZ=z
        if(taper>.85){
          high=Math.max(high,y-level)
          total+=out.foam
          if(!runout&&z>land&&z>line.edge-.6&&y>zone.bottom(line.x,z))land=z
        }
      }
      if(taper>.85)turnback=Math.max(turnback,back)
    }
    stats.height=high;stats.turnback=turnback;stats.foam=total/(rows*columns)
    if(!runout)stats.landward=Number.isFinite(land)?land:shore-.6
    stats.hitEnergy=power/columns
  }
  function columnAt(x,y,z,t,out={}){
    if(x<lines[0].x||x>lines[columns-1].x){
      out.bed=out.floor=zone.bottom(x,z);out.height=-Infinity;out.wet=false;out.ceiling=Infinity
      out.gap=Infinity
      out.medium=y<out.bed?'ground':'air'
      out.layers=out.foam=out.vx=out.vy=out.vz=0
      return out
    }
    zone.columnAt(x,y,z,t,out)
    if(runout&&z>runout.box[1]){
      runout.sample(x,z,wet,t)
      if(wet.weight>0&&out.layers===1) {
        out.height+=(wet.height-out.height)*wet.weight
        out.foam+=(Math.min(1,wet.foam*.84)*(out.torn??1)-out.foam)*wet.weight
        out.vz+=(wet.velocity-out.vz)*wet.weight
        out.vx+=(wet.lateral-out.vx)*wet.weight
        out.wet=out.height>y&&y>=out.floor
        out.medium=out.wet?'water':y<out.bed?'ground':'air'
        out.gap=out.height>out.floor&&y>=out.floor?y-out.height:Infinity
        out.ceiling=out.wet?out.height:y<out.floor&&out.height>out.floor?out.floor:Infinity
      }
    }
    return out
  }
  const sheet=createWaterSheet({columns,rows,overturn:true,
    sample(u,v,p,i){const l=lines[i%columns];p.x=l.x;p.y=level;p.z=l.edge+grid[Math.floor(i/columns)]},
    profile:{type:2,advance,accelerate:canGrid?
      native=>createSurfGrid(native,zone,lines,states,rows,stats,width,runout):null}})
  function crest(x,t){
    const l=zone.transect(x,crestLine)
    return zone.prepare(l,t,crestState).front
  }
  const hit={},crestState={},crestLine={},sprayLine={}
  function spray(source,t,target){
    const l=zone.transect(source.x,sprayLine)
    const id=zone.previousAt(l,t)
    zone.impact(l,id,hit)
    const age=t-hit.time
    if(age<0||age>.31||hit.energy<.034)return null
    target.x=hit.x+age*hit.vx*.48
    target.y=level+hit.height*(.032+.24*ramp(0,.09,age))
    target.z=hit.z+age*hit.vz*.79
    target.vx=hit.vx*.72
    target.vz=hit.vz*(.94-.94*age)
    target.speed=Math.max(.25,-hit.vy*1.14)*(1-.74*age/.31)
    return target
  }
  spray.cacheLaunch=zone.cacheLaunch===true
  const section={},event={},burst={}
  const plume=createEntrainment(0,Math.min(width,15),()=>level,(t,x,out)=>{
    const l=zone.transect(x,section)
    const hit=zone.impact(l,zone.previousAt(l,t),event)
    const age=t-hit.time
    const penetration=ramp(0,.29,age)
    const stock=penetration*Math.exp(-1.07*age)*(1-ramp(.58,.98,age/period))
    out.z=hit.z+hit.vz*.53*age/(1+.53*age)
    out.depth=Math.max(.0,Math.min(level-zone.bottom(x,out.z),hit.height*(.21+penetration*.94)))
    out.radius=.18+hit.height*(.42+.68*penetration)+.13*age
    out.density=stock*5.7*(1-Math.exp(-hit.energy))
    // The impact fan travels faster than the submerged air. Its apex
    // follows the same launch energy as the ballistic drops.
    const lift=Math.max(0,-hit.vy*1.14)
    const flight=Math.min(age,lift/9.81)
    out.lift=.095+(lift-4.905*flight)*flight
    out.front=hit.z+hit.vz*.97*age/(1+.43*age)
    out.spread=.21+.35*hit.height+.38*Math.min(age,1)
    // A breath around the plumes, gone before it can veil the wave behind.
    const jet=zone.plume?.(x,hit.id,burst).gain??.5
    out.mist=(.35+1.5*jet)*(1-Math.exp(-hit.energy*.81))*ramp(0,.089,age)*(1-ramp(.12,.5,age))
  })
  return {...sheet,chart:2,foam,overturn:true,stats,zone,crest,spray,plume,prepareRunout,
    columnAt,topAt:(x,z,t,out)=>columnAt(x,Infinity,z,t,out),runout,intersections:zone.intersections,events:zone.events,
    dispose(){sheet.dispose();runout?.dispose()}}
}
