// Shared by the inland renderer, the individual studies and the cove.
export const inland = ['creek','rapids','falls','lake','rain','shore']
const places = [
  ['creek','Creek'], ['rapids','Rapids'], ['falls','Waterfall'], ['lake','Lake'],
  ['snell','Under lilies','scene=lake&view=snell&env=original'], ['rain','Rain'],
  ['shore','Surf'], ['ride','Wave ride','scene=shore&study=barrel&view=ride'],
  ['swash','Beach'], ['lagoon','Lagoon'], ['mangrove','Mangroves'], ['swell','Open sea'], ['offshore','Workboat'],
  ['skiff','Skiff'], ['connected','Spillway'], ['freeze','Ice edge'], ['icicles','Icicles'], ['glacier','Glacier'],
  ['pack','Pack ice'],
  ['frost','Frozen falls','scene=falls&study=frost'], ['cove','Cove']
]
const icons = {
  mark:'M1 7q4 3 11-1t11-1M1 12q4 3 11-1t11-1M1 17q4 3 11-1t11-1',
  prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',chevron:'M6 9l6 6 6-6',
  leaf:'M5 18C0 7 13 6 20 3c1 10-1 19-13 16M3 22l11-11',
  reset:'M4 10a8.3 8.3 0 1 1 2 8M4 4v6h6',
  on:'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q7 7 0 14',
  off:'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6',
  camera:'M3 7h4l2-3h6l2 3h4v12H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0'
}
const icon=id=>'<svg aria-hidden="true" class="'+id+'" viewBox="0 0 24 24"><path d="'+icons[id]+'"/></svg>'
const button=(id,label,body)=>'<button type="button" id="'+id+'" title="'+label+'" aria-label="'+label+'">'+body+'</button>'
const $=id=>document.getElementById(id)
export function setPlay(playing){
  const el=$('play')
  el.title=playing?'Pause':'Play'
  el.setAttribute('aria-label',el.title)
  el.setAttribute('aria-pressed',String(playing))
}
export function dock(current,{primary=false,cove=false}={}){
  const panel=$('panel')
  panel.innerHTML=`
    <header>
      <button id="brand" type="button" aria-expanded="true" title="Collapse controls" aria-label="Collapse controls">${icon('mark')}<strong>WateryJS</strong></button>
      <div class="picker">
        ${button('prev','Previous scene',icon('prev'))}
        <label class="choice"><span id="counter"></span><select id="area" aria-label="Scene"></select>${icon('chevron')}</label>
        ${button('next','Next scene',icon('next'))}
      </div>
      ${primary||cove?'':'<label class="lens">'+icon('camera')+'<select id="view" aria-label="Camera"></select>'+icon('chevron')+'</label>'}
      <label class="quality"><span>Quality</span><select id="quality" aria-label="Quality"><option value="2">Ultra</option><option value="1">High</option><option value="0">Eco</option></select>${icon('chevron')}</label>
      <div class="actions">
        ${primary||cove?button('plants','Vegetation',icon('leaf')+'<span>Vegetation</span><i></i>'):''}
        ${button('reset',primary?'Reset camera':'Restart',icon('reset'))}
        ${cove?'':button('sound','Sound',icon('off')+icon('on'))}
        ${button('play','Pause','<svg aria-hidden="true" viewBox="0 0 24 24"><path class="on" d="M5 4h5v16H5zm9 0h5v16h-5z"/><path class="off" d="M6 3l15 9-15 9z"/></svg>')}
      </div>
    </header>
    <footer>
      ${primary?`<section id="dive" aria-label="Camera height" hidden>
        <div class="depth"><button data-dive="air">Air</button><input type="range" min="-1000" max="1000" step="1" value="1000" aria-label="Camera height"><button data-dive="dive" title="Dive or rise (D)">Dive</button><output>0 cm</output></div>
        <div class="angles"><button data-dive="surface" title="Waterline (X)">Waterline</button><button data-dive="sky">Look up</button><button data-dive="bank">Bank</button><button data-dive="eddy">Eddy</button></div>
      </section>`:''}
      ${cove?`<div id="presets"><button data-p="lagoon">Lagoon</button><button data-p="river">River</button><button data-p="ocean">Ocean</button><button data-p="glacier">Glacier</button><button id="dive">Dive ↓</button></div>`:''}
      ${cove?'':'<small id="keys">Drag to orbit · Scroll to zoom · Tap to splash</small>'}
    </footer>`
  const area=$('area'),brand=$('brand')
  for(const [id,title] of places)area.add(new Option(title,id))
  function update(id){
    current=id
    area.value=id
    $('counter').textContent='Scene '+String(area.selectedIndex+1).padStart(2,'0')+' / '+places.length
    if($('plants'))$('plants').hidden=!(cove||primary&&id!=='shore'&&id!=='ride')
  }
  update(current)
  function go(id){
    if(id===current)return
    if(primary&&inland.includes(id)&&panel.choose){
      panel.choose(id)
      return
    }
    const target=new URL(cove?'../':'./',location.href)
    const from=new URLSearchParams(location.search)
    if(id==='cove')target.pathname+='examples/lab.html'
    else target.search=places.find(p=>p[0]===id)[2]??(inland.includes(id)?'scene=':'study=')+id
    // The shallow and deep views share one reef, across two water solvers.
    const view=$('view')?.value
    if(current==='swash'&&view==='reef'&&id==='lagoon')target.searchParams.set('view','glide')
    if(current==='lagoon'&&(view==='glide'||view==='coral'||view==='garden')&&id==='swash')target.searchParams.set('view','reef')
    for(const k of ['gpu','gl','q','dpr','seed','fps','bake','bench','env'])if(from.has(k))target.searchParams.set(k,from.get(k))
    location.assign(target)
  }
  area.onchange=()=>{area.blur();go(area.value)}
  for(const [id,delta] of [['prev',-1],['next',1]]){
    $(id).onclick=()=>go(places[(places.findIndex(p=>p[0]===current)+delta+places.length)%places.length][0])
  }
  brand.onclick=()=>{
    const folded=panel.classList.toggle('folded')
    brand.setAttribute('aria-expanded',String(!folded))
    brand.title=folded?'Show controls':'Collapse controls'
    brand.setAttribute('aria-label',brand.title)
  }
  addEventListener('keydown',e=>{
    if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('select,input,textarea'))return
    if(e.code==='KeyH')panel.hidden=!panel.hidden
    if(e.code==='KeyR')$('reset').click()
    if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();$('play').click()}
  })
  panel.update=update
  return panel
}
