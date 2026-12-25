// Only the demo owns this preference. Explicit URL values never replace it.
const key='wateryjs.quality'
export function qualityControl(renderer,params,onChange) {
  const selector=document.getElementById('quality')
  const gpu=renderer.backend?.isWebGPUBackend&&!renderer.backend.device?.adapterInfo?.isFallbackAdapter
  let stored
  try { stored=localStorage.getItem(key) } catch {}
  const value=[params.get('q'),stored].find(v=>['0','1','2'].includes(v))
  let level=value===undefined?(gpu?2:1):Number(value)
  function show(){
    selector.value=String(level)
    const name=selector.selectedOptions[0].text
    selector.title='Quality · '+name
    renderer.domElement.dataset.quality=name.toLowerCase()
  }
  show()
  selector.onchange=()=>{
    level=Number(selector.value)
    show()
    selector.blur()
    params.set('q',level)
    const url=new URL(location.href)
    url.searchParams.set('q',level)
    if(url.protocol!=='file:')history.replaceState(null,'',url)
    try { localStorage.setItem(key,level) } catch {}
    onChange(level)
  }
  return {
    get level(){return level},
    get fps(){return !level||params.get('fps')==='30'?30:60},
    ratio(high){
      // A film or measurement can request a particular drawing buffer.
      const fixed=Number(params.get('dpr'))
      if(fixed>0&&Number.isFinite(fixed))return Math.min(fixed,8192/Math.max(1,innerWidth,innerHeight))
      const pixels=Math.max(1,innerWidth*innerHeight)
      if(!level)return Math.min(high,1,Math.sqrt(1120000/pixels))
      if(level===1)return high
      // Multiple full-resolution colour/depth passes run before the surface.
      return Math.min(2.5,Math.max(1.33,devicePixelRatio*1.12),Math.sqrt(5120000/pixels),8192/Math.max(1,innerWidth,innerHeight))
    },
    // A shadow may also be bound by an ice or reflection prepass.
    // Allocate it once at scene entry, before the first encoder sees it.
    shadows(scene){
      scene.traverse(light=>{
        if(!light.isDirectionalLight||!light.castShadow||light.shadow.map)return
        const base=light.shadow.mapSize
        const scale=level===2?Math.max(1,Math.min(1.5,4096/Math.max(base.x,base.y))):level===0?.5:1
        base.multiplyScalar(scale).round()
      })
    }
  }
}
