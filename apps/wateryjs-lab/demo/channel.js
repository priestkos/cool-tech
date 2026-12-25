export function plungeStudy(scene,water,{site,spray}){
  const sheet=site.settings.sheet
  const falls=!!sheet.spill
  let t=0
  return {update(time){t=time},
    shot(view){
      if(!falls)return view==='side'?[1.24,.51,.21,-.37,.03,-.52]:null
      const views={
        side:[1.81,.49,-.41,.03,.35,-1.28],
        behind:[1.277,.256,-1.29,.29,.26,-.95],
        lip:[-.84,1.02,-1.96,.6,.73,-1.34],
        long:[-.26,.59,1.75,.39,.39,-1.03],
        pool:[.85,.29,.45,.46,.165,-.91]
      }
      return views[view]??views.long
    },
    proof(){
      const v=sheet.stats
      return {study:'plunge',t,unit:falls?'m³/s':'m/s',value:falls?v.outlet:v.peakSpeed,
        ...(v??{}),particles:spray.object.count}
    },dispose(){}}
}
