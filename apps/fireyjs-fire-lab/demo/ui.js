import { catalog, groups } from './catalog.js'
import { palettes } from '../src/presets.js'
import { maxSeek } from './session.js'
import { icon } from './icons.js'
import './lab.css'
import './panels.css'

const hues = {
  flame:['Natur','Natural','#ad2604','#ff970c'], gas:['Gas','Gas','#102fff','#55d5ff'],
  copper:['Kupfer','Copper','#028e72','#5bffd5'],sodium:['Natrium','Sodium','#f67900','#ffdc41'],
  lithium:['Lithium','Lithium','#ca0426','#ff6392'],potassium:['Kalium','Potassium','#7342e4','#e7b5ff'],
  strontium:['Strontium','Strontium','#d80600','#ff6d33'],boron:['Bor','Boron','#5d9c06','#c3ff30'],
  jet:['Plasma','Plasma','#7f44d4','#ffa57a'],methane:['Methan','Methane','#3364fe','#9ffbff'],
  vacuum:['Vakuum','Vacuum','#6732a7','#b8e4ff'],xenon:['Xenon','Xenon','#0c4cb2','#09ddff'],
  arc:['Lichtbogen','Arc','#557ada','#e9ffff'],wisp:['Irrlicht','Wisp','#3422b5','#61f8fa']
}
function timeLabel(seconds) {
  return Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
}
function rangeProgress(el) {
  el.style.setProperty('--amount',100*(Number(el.value)-Number(el.min))/(Number(el.max)-Number(el.min))+'%')
}
const query=id=>document.getElementById(id)
const preview=i=>`<span class="preview" aria-hidden="true" style="background-position:${i%4*100/3}% ${Math.floor(i/4)*100/7}%"></span>`
const pad=n=>String(n).padStart(2,'0')
const paletteKeys=Object.keys(palettes)
const swatch=id=>`<i class="swatch" aria-hidden="true" style="--start:${hues[id][2]};--end:${hues[id][3]};--sample:${100*paletteKeys.indexOf(id)/(paletteKeys.length-1)}%"></i>`
function choices(table,selected){
  return table.map(([value,name])=>`<option value="${value}" ${value===selected?'selected':''}>${name}</option>`).join('')
}
function iconButton(id,graphics,label,style='') {
  return `<button type="button" class="${style}" id="${id}" title="${label}" aria-label="${label}">${icon(graphics)}</button>`
}
const encodeTip=(a,b)=>`<span><kbd>${a}</kbd> · ${b}</span>`

export function mountLab(api) {
  const box=query('lab'), hint=query('hint')
  let lang,entry,state,panel='',family=-1,hintTimer,returnTo,stamps,charge,nextReadout=0
  const txt=(de,en)=>lang==='en'?en:de
  const touch=matchMedia('(pointer:coarse)').matches
  const groundHint=()=>touch?txt('Zum Zünden tippen · Zum Löschen gedrückt halten','Tap the ground to ignite · Hold to quench'):
    txt('Auf den Boden klicken zum Zünden · Umschalt + Klick zum Löschen','Click the ground to ignite · Shift + click to quench')
  const name=key=>hues[key][lang==='en'?1:0]
  const number=n=>String(n).replace('.',lang==='en'?'.':',')
  const units=(x,symbol=' %')=>number(Math.round(x*100))+symbol
  const decimal=n=>number(Math.round(n*10)/10)
  const isEngine=()=>entry.group===7
  const cooling=()=>entry.group===5||['lava','magma'].includes(entry.id)
  const hasTint=()=>!!state.palette
  const customButton=(key,ico,label)=>{
    const el=query(key)
    el.title=label
    el.setAttribute('aria-label',label)
    el.innerHTML=icon(ico)
  }
  function feedback(label,delay=2400){
    clearTimeout(hintTimer)
    hint.hidden=!label
    hint.textContent=label
    if(label)hintTimer=setTimeout(()=>{hint.hidden=true},delay)
  }
  function measure(){
    const h=query('deck').offsetHeight+14
    document.body.style.setProperty('--deck',h+'px')
    return box.classList.contains('immersive')?0:h+Math.max(0,innerHeight-query('desk').getBoundingClientRect().bottom)
  }
  function thermalPanel(){
    const cool=txt('Kühlen','Cool'),heat=txt('Heizen','Heat')
    const liquid=txt('Flüssig','Liquid')
    const hint=txt('Links kühlen, Mitte aus, rechts heizen','Cool to the left, off in the middle, heat to the right')
    return `<label class="thermal" title="${hint}">
      <span class="ends"><span>${icon('snow')}${cool}</span>
        <output for="thermal" id="thermalRead"></output>
        <span>${heat}${icon('flame')}</span></span>
      <input id="thermal" type="range" min="-1" max="1" step=".01" list="neutral" aria-label="${cool} / ${heat}">
      <datalist id="neutral"><option value="0" label="${txt('Aus','Off')}"></option></datalist>
    </label>
    <div id="phase" role="meter" aria-label="${liquid}" aria-valuemin="0" aria-valuemax="100">
      <span>${liquid}<span id="liquidRead"></span></span><i></i>
    </div>`
  }
  function valve(){
    const command=state.lit?state.intensity:-state.quench
    const input=query('thermal')
    input.value=command
    rangeProgress(input)
    const amount=units(Math.abs(command)),off=txt('Aus','Off')
    const label=command>0?txt('Heizen','Heat'):txt('Kühlen','Cool')
    input.parentElement.dataset.side=command>0?'heat':command<0?'cool':'off'
    input.setAttribute('aria-valuetext',command?label+' '+amount:off)
    query('thermalRead').value=command?(command>0?'+':'−')+amount:off
  }
  function transport(){
    customButton('play',state.paused?'play':'pause',(state.paused?txt('Abspielen','Play'):txt('Pause','Pause'))+'  ·  '+txt('Leertaste','Space'))
    query('play').dataset.paused=String(state.paused)
    customButton('sound',state.audio?'volume':'mute',(state.audio?txt('Ton ausschalten','Mute'):txt('Ton einschalten','Sound on'))+'  ·  M')
    query('sound').setAttribute('aria-pressed',String(state.audio))
    const fs=document.fullscreenElement
    customButton('screen',fs?'contract':'expand',(fs?txt('Vollbild verlassen','Exit fullscreen'):txt('Vollbild','Fullscreen'))+'  ·  F')
    if(state.lava)valve()
    const off=!state.lit
    box.toggleAttribute('data-cold',off||!state.intensity)
    const action=isEngine()||entry.id==='ash'?(off?txt('Starten','Start'):txt('Stoppen','Stop')):
      cooling()?(off?txt('Heizen','Heat'):txt('Kühlen','Cool')):
      off?txt('Zünden','Ignite'):txt('Löschen','Douse')
    const control=query('toggle')
    control.dataset.off=String(off)
    control.innerHTML=icon(off?'flame':isEngine()||entry.id==='ash'?'pause':cooling()?'snow':'droplet')+action
    control.title=action+'  ·  E'
    query('speed').value=String(state.speed)
  }
  function tintButton(){
    // The pilot inside the brass dial and the three vents pick up
    // the source hue. Scales and text keep a stable contrast.
    const key=state.palette??(entry.id==='weld'?'arc':'flame')
    const natural=key==='flame'
    box.style.setProperty('--pilot',natural?'#ff8216':hues[key][2])
    box.style.setProperty('--ignition',natural?'#ffdb66':hues[key][3])
    const color=query('color')
    color.innerHTML=hasTint()?swatch(state.palette)+
      (name(state.palette).length>7?`<small>${name(state.palette)}</small>`:name(state.palette))+icon('down'):
      icon('view')+txt('Ansicht','View')
    color.title=hasTint()?txt('Flammenfarbe wählen','Choose flame colour'):txt('Kamera wählen','Choose camera')
    color.setAttribute('aria-label',color.title)
  }
  function clock(t,metrics,result,drive=1){
    const range=query('time')
    const level=result.glow??result.power??result.heat??state.intensity
    const next=state.lava?Math.round(16*result.heat):
      Math.max(0,Math.min(16,Math.round(13*level*(.65+.35*drive))))
    if(state.lava){
      const phase=query('phase'),amount=String(Math.round(100*result.liquid))
      if(phase.getAttribute('aria-valuenow')!==amount){
        phase.setAttribute('aria-valuenow',amount)
        phase.style.setProperty('--melt',amount+'%')
        query('liquidRead').textContent=amount+' %'
      }
    }
    if(charge!==next){
      query('title').style.setProperty('--charge',next*6.25+'%')
      charge=next
    }
    // Extend the ruler on demand. Shrinking it underneath the pointer
    // while scrubbing backwards causes each new input to jump further.
    if(t>Number(range.max))range.max=Math.min(maxSeek,Math.ceil(t/state.duration)*state.duration)
    range.value=t
    rangeProgress(range)
    const stamp=timeLabel(t)
    if(stamps!==stamp) {query('elapsed').value=stamp;stamps=stamp}
    if(panel!=='settings')return
    const now=performance.now()
    if(!state.paused&&!metrics.idle&&now<nextReadout)return
    nextReadout=now+208
    const info=[metrics.renderer, (state.paused?'Ⅱ':metrics.idle?'0 fps':Math.round(metrics.fps||0)+' fps'),
      metrics.calls+' '+txt('Aufrufe','draws'),metrics.triangles.toLocaleString(lang)+' '+txt('Dreiecke','triangles'),
      metrics.width+' × '+metrics.height]
    if(result.thermal)info.push(txt('Brennstoff ','Fuel ')+units(result.fuel))
    if(result.crust!=null)info.push(txt('Kruste ','Crust ')+units(result.crust))
    if(result.liquid!=null&&!result.crust&&['cast','melt'].includes(entry.id))info.push(txt('Schmelze ','Melt ')+units(result.liquid))
    if(result.active!=null)info.push(result.active+' '+txt('Brandherde','sources'))
    const line=info.join('   ·   '),readout=query('readout')
    if(readout.textContent!==line)readout.textContent=line
  }
  function close(focus=true){
    if(!panel)return
    query('drawer').hidden=true
    query('drawer').replaceChildren()
    returnTo?.setAttribute('aria-expanded','false')
    if(focus && returnTo?.isConnected)returnTo.focus({preventScroll:true})
    panel=''
  }
  function grid(){
    const current=catalog.indexOf(entry)
    const list=query('choices')
    list.innerHTML=catalog.map((choice,i)=>{
      if(family!==-1&&choice.group!==family)return ''
      return `<button data-index="${i}" aria-current="${i===current}">
        ${preview(i)}<span>${choice[lang]}${i===current?icon('check'):''}</span>
      </button>`
    }).join('')
    query('family').value=String(family)
    list.scrollTop=0
    list.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
    for(const b of query('families').children)b.setAttribute('aria-pressed',String(Number(b.dataset.group)===family))
  }
  function slider(id,label,min,max,step,value,format=units,graphic){
    const out=`<span><b>${label}</b> <output id="${id}Read" for="${id}">${format(value)}</output></span>
      <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${label}">`
    return `<label class="${graphic?'control':'setting'}">${graphic?icon(graphic):''}${out}</label>`
  }
  const select=(key,label,table)=>`<label class="setting"><span>${label}</span>
    <select id="${key}" data-option="${key}">${choices(table,state[key])}</select></label>`
  const toggle=(key,label)=>`<label class="setting"><span>${label}</span>
    <input type="checkbox" id="${key}" data-option="${key}" ${state[key]?'checked':''}></label>`
  const views=()=>[['design',txt('Original','Original')],['near',txt('Nah','Close-up')],['far',txt('Total','Wide')],
    ['side',txt('Seite','Side')],['top',txt('Von oben','Overhead')]]
  function settings(){
    const t=txt, area=state.area, engine=isEngine()
    const debug=[['final',t('Bild','Final')],['raw',t('Ohne Bloom','No bloom')],['bloom','Bloom'],['luminance',t('Leuchtdichte','Luminance')],['depth',t('Tiefe','Depth')],['focus',t('Unschärfe','Defocus')]]
    if(state.volume)debug.push(['density',t('Dichte','Density')],['heat',t('Hitze','Heat')],['flow',t('Strömung','Flow')],['sheet',t('Struktur','Structure')],['slices',t('Volumen','Volume')])
    if(state.particles)debug.push(['particles',t('Partikel','Particles')])
    return `<div class="scroll"><div id="params">
      ${select('view',t('Kamera','Camera'),views())}
      ${select('quality',t('Qualität','Quality'),[['preview',t('Sparsam','Preview')],['balanced',t('Normal','Balanced')],['high',t('Hoch','High')]])}
      ${select('fps',t('Bildrate','Frame limit'),[[30,'30 fps'],[60,'60 fps']])}
      ${select('debug',t('Bildanalyse','Inspection'),debug)}
      ${select('lang',t('Sprache','Language'),[['de','Deutsch'],['en','English']])}
      <label class="setting"><span>Seed</span><input id="seed" data-option="seed" type="number" step="1" min="0" max="2147483647" value="${state.seed}"></label>
      ${slider('exposure',t('Belichtung','Exposure'),.35,1.9,.01,state.exposure)}
      ${state.smoky?slider('smoke',t('Rauch','Smoke'),0,2,.01,state.smoke):''}
      ${state.particles?slider('sparks',t('Funken','Sparks'),0,2,.01,state.sparks):''}
      ${area?slider('rain',t('Regen','Rain'),0,1,.01,state.rain):''}
      ${engine&&entry.id!=='hall'?slider('pressure',t('Außendruck','Air pressure'),0,1,.01,state.pressure):''}
      ${state.consumable?toggle('burn',entry.id==='candle'?t('Wachs schmelzen','Melt wax'):t('Abbrand','Consume fuel')):''}
      ${state.shimmer?toggle('haze',t('Hitzeflimmern','Heat shimmer')):''}
      ${slider('volume',t('Lautstärke','Volume'),0,1,.01,state.volumeGain)}
      <div class="setting"><button id="copy" class="bezel">${icon('copy')}${t('Ansicht kopieren','Copy view link')}</button></div>
    </div><div id="readout"></div>
    <div class="tips">
      ${encodeTip(t('Ziehen','Drag'),t('Drehen','Orbit'))}
      ${encodeTip(touch?t('Zwei Finger','Pinch'):t('Mausrad / Pinch','Wheel / pinch'),'Zoom')}
      ${touch?'':encodeTip(t('Doppelklick','Double click'),t('Kamera zurück','Reset camera'))+
        encodeTip('H',t('Menü','Controls'))+encodeTip('R',t('Neustart','Restart'))}
      ${area?encodeTip(touch?t('Tippen / Halten','Tap / Hold'):t('Klick / Umschalt + Klick','Click / Shift + click'),t('Zünden / Löschen','Ignite / quench')):''}
    </div></div>`
  }
  function open(which,button,focus=true){
    if(which===panel){close();return}
    close(false)
    returnTo=query(button)
    returnTo.setAttribute('aria-expanded','true')
    hint.hidden=true
    const t=txt, drawer=query('drawer')
    panel=which
    const title={gallery:t('Szenen','Scenes'),settings:t('Einstellungen','Settings'),
      tints:t('Flammenfarbe','Flame colour'),views:t('Kamera','Camera')}[panel]
    const families=[t('Alle','All'),...groups.map(g=>g[lang==='de'?1:0])]
    const filter=which==='gallery'?`<select id="family" aria-label="${t('Kategorie','Category')}">
      ${families.map((label,i)=>`<option value="${i-1}">${label}</option>`).join('')}</select>`:''
    const header=`<header><h2 id="drawerLabel">${title}</h2>${filter}${iconButton('close','close',t('Schließen','Close')+'  ·  Esc')}</header>`
    let body
    if(which==='gallery'){
      family=-1
      body=`<div id="families">${families.map((n,i)=>`<button data-group="${i-1}">${n}</button>`).join('')}</div>
        <div id="choices" class="scroll"></div>`
    }else if(which==='settings')body=settings()
    else if(which==='tints'){
      body=`<div id="tints" class="scroll">${paletteKeys.map(key=>`<button data-hue="${key}" aria-current="${key===state.palette}">${swatch(key)}${name(key)}${key===state.palette?icon('check'):''}</button>`).join('')}</div>`
    }else body=`<div id="tints" class="scroll">${views().map(([key,title])=>`<button data-view="${key}" aria-current="${key===state.view}">${icon('view')}${title}</button>`).join('')}</div>`
    drawer.hidden=false
    drawer.innerHTML=header+body
    drawer.querySelectorAll('input[type=range]').forEach(rangeProgress)
    if(which==='gallery')grid()
    if(focus)query('close').focus({preventScroll:true})
    if(which==='settings'){nextReadout=0;api.describe()}
  }
  function busy(next){
    const button=query('scene')
    if(!button)return
    const name=next[lang]
    button.innerHTML=preview(catalog.indexOf(next))+
      '<span><strong class="'+(name.length>10?'long':'')+'">'+name+'</strong><small>'+txt('Lädt…','Loading…')+'</small></span>'
  }
  function show(next,options,reopen=false){
    close(false)
    entry=next;state=options;lang=state.lang;stamps='';charge=undefined
    document.documentElement.lang=lang
    document.title=entry[lang]+' · FireyJS'
    const t=txt,heating=cooling(),engine=isEngine()
    const pos=catalog.indexOf(entry)
    const power=engine?t('Schub','Thrust'):heating?t('Wärme','Heat'):t('Stärke','Intensity')
    const second=state.lava?'':engine?slider('angle',t('Schwenk','Gimbal'),-17,17,.1,state.angle,n=>decimal(n)+'°','wave'):
      heating?slider('cooling',t('Kühlung','Cooling'),0,1,.01,state.cooling,units,'snow'):
        slider('wind',t('Wind','Wind'),-6,6,.1,state.wind,n=>decimal(n)+' m/s','wind')
    const rates=[.1,.25,.5,1,1.5,2,4].map(v=>[v,number(v)+'×'])
    const label=entry[lang]
    box.innerHTML=`<section class="instrument" id="desk" aria-label="FireyJS">
      <div class="frame"><div class="case"><div class="plate">
        <section class="drawer" id="drawer" aria-labelledby="drawerLabel" hidden></section>
        <div id="deck">
          ${iconButton('play','pause','Pause')}
          <div id="selector">
            <h1 id="title">FireyJS <small>${t('Feuerlabor','Fire lab')}</small></h1>
            <div id="browse">
              ${iconButton('prev','left',t('Vorige Szene','Previous scene')+'  ·  ←','arrow')}
              <button id="scene" aria-expanded="false" aria-controls="drawer" title="${t('Alle Szenen','Scene gallery')}  ·  G">
                ${preview(pos)}
                <span><strong class="${label.length>10?'long':''}">${label}</strong>
                <small>${pad(pos+1)} / ${catalog.length}</small></span>
              </button>
              ${iconButton('next','right',t('Nächste Szene','Next scene')+'  ·  →','arrow')}
            </div>
          </div>
          <div id="sliders">
            ${state.lava?thermalPanel():slider('intensity',power,0,engine?1.35:heating?1:1.75,.01,state.intensity,units,'flame')}
            ${second}
          </div>
          <div id="actions"><button id="color" class="bezel" aria-expanded="false" aria-controls="drawer"></button>
            <button id="toggle" class="bezel"></button></div>
          <div id="tools">
            ${iconButton('sound','mute','Audio')}
            ${iconButton('settings','settings',t('Einstellungen','Settings')+'  ·  I')}
            ${iconButton('screen','expand',t('Vollbild','Fullscreen'))}
            ${iconButton('hide','hide',t('Menü ausblenden','Hide controls')+'  ·  H')}
          </div>
          <div id="transport">
            ${iconButton('restart','reset',t('Von vorn','Restart')+'  ·  R')}
            <output id="elapsed" for="time" aria-live="off">0:00</output>
            <input id="time" type="range" min="0" max="${state.duration}" step=".01" value="0" aria-label="${t('Zeit','Time')}">
            <label class="rate"><select id="speed" data-option="speed" aria-label="${t('Tempo','Speed')}">${choices(rates,state.speed)}</select>${icon('down')}</label>
            ${iconButton('shot','camera',t('Bild speichern','Save frame')+'  ·  S')}
          </div>
        </div>
        <i class="screw left" aria-hidden="true"></i><i class="screw right" aria-hidden="true"></i>
      </div></div></div><div class="vents" aria-hidden="true"><i></i><i></i><i></i></div>
    </section>`
    query('settings').setAttribute('aria-controls','drawer')
    query('settings').setAttribute('aria-expanded','false')
    box.querySelectorAll('input[type=range]').forEach(rangeProgress)
    tintButton()
    transport()
    if(reopen)open('settings','settings',false)
  }
  function immersive(hidden,notify=true){
    close(false)
    box.classList.toggle('immersive',hidden)
    if(hidden&&notify)feedback(txt('Einblenden mit H oder einem Tipp ins Bild','Press H or tap to show controls'))
    else feedback('')
  }
  function action(key){
    if((key==='scene'||key==='settings')&&box.classList.contains('immersive'))api.action('hide')
    if(key==='scene')open('gallery','scene')
    else if(key==='settings')open('settings','settings')
    else if(key==='color')open(hasTint()?'tints':'views','color')
    else if(key==='close')close()
    else api.action(key)
  }
  box.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button)return
    const data=button.dataset
    if(data.index!==undefined){close(false);api.choose(catalog[Number(data.index)].id)}
    else if(data.group!==undefined){family=Number(data.group);grid()}
    else if(data.hue){api.change('palette',data.hue);tintButton();close()}
    else if(data.view){api.change('view',data.view);close()}
    else action(button.id)
  })
  // A drag through neutral can emit a series of small positive values.
  // Resume the setting before the drag, not the last tick above zero.
  let heatAtGrab
  box.addEventListener('pointerdown',e=>{
    heatAtGrab=e.target.id==='thermal'?state.intensity:undefined
  })
  box.addEventListener('pointercancel',()=>{heatAtGrab=undefined})
  box.addEventListener('keydown',()=>{heatAtGrab=undefined})
  box.addEventListener('input',e=>{
    const el=e.target
    if(el.type!=='range')return
    const x=Number(el.value)
    if(el.id==='thermal'){api.change('thermal',x,heatAtGrab);return}
    rangeProgress(el)
    if(el.id==='time'){api.seek(x);return}
    const label=el.id==='angle'?decimal(x)+'°':el.id==='wind'?decimal(x)+' m/s':units(x)
    query(el.id+'Read').value=label
    api.change(el.id==='volume'?'volumeGain':el.id,x)
    if(el.id==='intensity')box.toggleAttribute('data-cold',!state.lit||!x)
  })
  box.addEventListener('change',e=>{
    const el=e.target
    if(el.id==='thermal'){heatAtGrab=undefined;return}
    if(el.id==='family'){family=Number(el.value);grid();return}
    if(!el.dataset.option)return
    const v=el.type==='checkbox'?el.checked:el.type==='number'||el.id==='speed'||el.id==='fps'?Number(el.value):el.value
    if(el.type==='number'&&!el.checkValidity()){el.value=String(state.seed);return}
    api.change(el.dataset.option,v)
  })
  return {show,busy,feedback,groundHint,clock,transport,txt,measure,action,immersive,close,get panel(){return panel}}
}
