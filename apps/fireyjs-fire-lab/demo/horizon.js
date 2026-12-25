import { ImageLoader, BackSide, CanvasTexture, Color, DoubleSide, PlaneGeometry, RepeatWrapping, SphereGeometry, SRGBColorSpace, Vector4 } from 'three'
import { makeMaterial } from '../src/shader.js'
import { clamp, mix, periodic, random, smooth, TAU } from '../src/math.js'

// The far shore lives on a cylindrical horizon. The water below it is
// actual geometry. Its reflected ray hits the same horizon at a different
// elevation as the eye moves, perturbed by a travelling normal field.
const skies = {
  lake:['#060d21','#172b52','#415882','#b97487','#faaa73'],
  smoke:['#090e1d','#242834','#6a4b55','#bb735c','#ffb269'],
  alpine:['#17122b','#383b66','#d97882','#fcad67','#ffdc9c'],
  night:['#040919','#071832','#1d3768','#45557f','#736083'],
  ash:['#14131d','#423b46','#877478','#d49262','#ffba78']
}
function gradient(ctx,y0,y1,colors) {
  const g=ctx.createLinearGradient(0,y0,0,y1)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}
// Keep only the most recent sky raster. No global scene, GPU texture or
// renderer reference survives disposal. Adjacent shots often share the sky.
let skyCache
function skyTexture(kit,canvas){
  const map=kit.own(new CanvasTexture(canvas))
  map.wrapS=RepeatWrapping
  map.colorSpace=SRGBColorSpace
  map.anisotropy=4
  return map
}
export function horizonMap(kit,name='lake',vista,veil){
  const key=name+'|'+(veil??'')+'|'+(vista?.src??'')
  return kit.share('horizon'+key,()=>{
    if(skyCache?.key===key)return skyTexture(kit,skyCache.canvas)
    const palette=skies[name], W=4096, H=1024, horizon=662
    const canvas=document.createElement('canvas')
    canvas.width=W; canvas.height=H
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
    const rand=random(7301), noise=periodic(256,733)
    // The short octaves only span part of the 256-cell periodic field.
    // Carry them across the azimuth seam without flattening the ridges.
    function wrap(u,frequency,y) {
      const current=noise(frequency*u,y)
      if(u>=.097||frequency===256)return current
      return mix(noise(frequency*(1+u),y),current,smooth(0,.097,u))
    }
    ctx.fillStyle=gradient(ctx,150,horizon,palette)
    ctx.fillRect(0,0,W,H)
    const sunX=W*.708
    const warm=ctx.createRadialGradient(sunX,horizon,0,sunX,horizon,543)
    warm.addColorStop(0,name==='night'?'#ffba9844':'#ffd491ae')
    warm.addColorStop(1,'#ff934800')
    ctx.fillStyle=warm;ctx.fillRect(0,0,W,H)
    // Strata, stretched parallel to the visible horizon.
    const image=ctx.getImageData(0,0,W,horizon)
    const px=image.data
    for(let y=0;y<horizon;y+=2) for(let x=0;x<W;x+=2) {
      const u=x/W,v=y/horizon
      const roll=wrap(u,16,9*v)
      const w=v+roll*.081
      const fil=.48*wrap(u,32,w*33)+.29*wrap(u,64,w*76)+.16*wrap(u,128,w*91)+.07*noise(u*256,w*170)
      const cloud=smooth(.46,.79,fil)*smooth(.12,.58,v)*(1-smooth(.92,1,v))
      const light=(1-smooth(.74,.97,v))
      const alpha=cloud*(.18+v*.45)
      for(let j=0;j<2;j++) for(let i=0;i<2;i++) {
        const k=((y+j)*W+x+i)*4
        const grain=(rand()-.5)*3
        px[k]=mix(px[k],206-140*light,alpha)+grain
        px[k+1]=mix(px[k+1],119-66*light,alpha)+grain
        px[k+2]=mix(px[k+2],124-32*light,alpha)+grain
      }
    }
    ctx.putImageData(image,0,0)
    for(let i=0;i<4100;i++){
      const y=rand()*horizon*.82
      ctx.fillStyle='rgba(215,228,255,'+(.18+rand()*.77)*(1-smooth(242,562,y))+')'
      ctx.beginPath();ctx.arc(rand()*W,y,.19+rand()**6*1.12,0,TAU);ctx.fill()
    }
    const moonX=W*.793, moonY=516
    if(name==='lake'||name==='night'){
      const glow=ctx.createRadialGradient(moonX,moonY,6,moonX,moonY,78)
      glow.addColorStop(0,'#ffdfce48');glow.addColorStop(1,'#eaeaff00')
      ctx.fillStyle=glow;ctx.fillRect(moonX-78,moonY-78,156,156)
      ctx.fillStyle='#ffebd4'
      ctx.beginPath();ctx.arc(moonX,moonY,11,0,TAU);ctx.fill()
    }
    const colors=name==='night'?['#2f3554','#212b45','#162337','#101c30','#0a1322']
      :name==='lake'?['#6d5065','#4a405d','#30344f','#1a263e','#0f1a2a']
      :['#985f5c','#664651','#423440','#2f2732','#1b1924']
    for(let i=0;i<5;i++) {
      const top=new Float32Array(W+1)
      for(let x=0;x<=W;x++) {
        const u=x/W
        const a=wrap(u,8,i*17+2), b=wrap(u,32,i*41+1)
        const c=wrap(u,64,i*23+14),d=noise(u*256,i*9+4)
        const peak=1-Math.abs(b-.51)*1.85
        const width=1-.54*Math.exp(-((u-.732)**2)/.0019)
        const ridge=(16+100*a+44*peak+24*c+8*d+rand()*1.8)*width
        top[x]=horizon-ridge*(1.17-i*.23)-Math.max(0,2-i)*6
      }
      ctx.fillStyle=gradient(ctx,horizon-150+i*23,horizon,[colors[i],colors[i],i<3?'#784f65':colors[i]])
      ctx.beginPath()
      ctx.moveTo(0,horizon)
      for(let x=0;x<=W;x++)ctx.lineTo(x,top[x])
      ctx.lineTo(W,horizon);ctx.closePath();ctx.fill()
      if(i<2) {
        for(let x=3;x<W-3;x++){
          const slope=top[x-3]-top[x+3]
          if(slope<1)continue
          const length=Math.min(32,(horizon-35-top[x])*.289*rand()+2)
          ctx.strokeStyle='rgba(255,195,169,'+clamp(slope*.007,0,.10)+')'
          ctx.beginPath();ctx.moveTo(x,top[x])
          ctx.lineTo(x-.67*length,top[x]+length*.59)
          ctx.lineTo(x-1.26*length,top[x]+length)
          ctx.stroke()
        }
      }
      if(i>2){
        ctx.fillStyle=colors[i]
        for(let x=0;x<W;x+=.76+rand()*2.2){
          const y=top[x|0], h=rand()**2*(i===4?12:6)+1
          ctx.beginPath();ctx.moveTo(x-h*.19,y+1);ctx.lineTo(x,y-h);ctx.lineTo(x+h*.21,y+1);ctx.fill()
        }
      }
    }
    if(name==='lake'||name==='night'){
      for(let j=0;j<18;j++){
        const x=rand()*W
        for(let k=0;k<rand()*24+2;k++){
          const w=.7+rand()*2.4
          ctx.fillStyle=rand()>.45?'#ffc478':'#dd8b50'
          ctx.fillRect(x+rand()*60,horizon-1-rand()*6,w,.6+rand()*1.5)
        }
      }
    }
    ctx.fillStyle=colors[4];ctx.fillRect(0,horizon,W,H-horizon)
    if(vista) {
      // Only a distant land strip belongs to the sky. The reflected part of
      // the source is excluded. Roll off the edges behind the nearby forest.
      const sheet=document.createElement('canvas')
      const flat=name==='ash'||name==='smoke'
      sheet.width=flat?1753:1512;sheet.height=flat?319:name==='alpine'?398:474
      const g=sheet.getContext('2d')
      g.drawImage(vista,0,0,vista.width,Math.round(vista.height*.664),0,0,sheet.width,sheet.height)
      g.globalCompositeOperation='destination-in'
      const edge=g.createLinearGradient(0,0,sheet.width,0)
      for(const [u,v] of [[0,0],[.09,1],[.91,1],[1,0]])edge.addColorStop(u,'rgba(0,0,0,'+v+')')
      g.fillStyle=edge;g.fillRect(0,0,sheet.width,sheet.height)
      g.fillStyle=gradient(g,0,137,['transparent','#000'])
      g.fillRect(0,0,sheet.width,sheet.height)
      ctx.globalAlpha=flat?.86:name==='alpine'?.66:1
      const center=name==='ash'?.876:name==='night'?.72:name==='smoke'?.853:.744
      const x=W*center-sheet.width/2
      ctx.drawImage(sheet,x,horizon-sheet.height)
      if(x+sheet.width>W)ctx.drawImage(sheet,x-W,horizon-sheet.height)
      ctx.globalAlpha=1
    }
    if(name==='lake'||name==='night'){
      // Distant pools of warm light sit at the waterline in the same
      // texture sampled by the reflected eye ray. Keep the peaks small.
      for(const [u,count] of [[.692,4],[.705,2],[.789,3],[.796,2],[.818,6]]){
        const x=u*W,y=horizon-3.13
        const bloom=ctx.createRadialGradient(x,y,0,x,y,23)
        bloom.addColorStop(0,'rgba(248,142,58,.263)')
        bloom.addColorStop(.42,'rgba(237,124,71,.114)')
        bloom.addColorStop(1,'rgba(229,105,43,0)')
        ctx.fillStyle=bloom
        ctx.fillRect(x-24,y-25,48,29)
        for(let i=0;i<count;i++){
          ctx.fillStyle=rand()<.61?'#eca469':'#ffc784'
          ctx.fillRect(x+rand()*22-11,y+2*rand()-1,.96+rand()*1.8,.72+rand()*.84)
        }
      }
    }
    if(veil){
      // Continue the district's inscattering through the tree line.
      // A low horizon must never expose an unlit band behind the streets.
      const mist=ctx.createLinearGradient(0,horizon-106,0,horizon+6)
      mist.addColorStop(0,veil+'00')
      mist.addColorStop(.58,veil+'a1')
      mist.addColorStop(1,veil)
      ctx.fillStyle=mist
      ctx.fillRect(0,horizon-106,W,H-horizon+106)
    }
    skyCache={key,canvas}
    return skyTexture(kit,canvas)
  })
}

export async function distant(kit, renderer, {name='lake',lake=true,level=-.38,range=110,air}={}) {
  const vista=await new ImageLoader().loadAsync(new URL('./range.webp',import.meta.url).href)
  const tint={night:0x536889,ash:0xffcbab,alpine:0xffe6da,smoke:0xc88977}[name]??0xb5b7c8
  const filter=new Color(tint)
  const veil=air?'#'+new Color().setRGB(air.r/filter.r,air.g/filter.g,air.b/filter.b).getHexString():undefined
  const map=horizonMap(kit,name,vista,veil)
  const sky=new SphereGeometry(range,112,64)
  const attr=sky.attributes.uv
  for(let i=0;i<attr.count;i++) {
    // At infinity one radian occupies W / 2π pixels in both directions.
    const elevation=(attr.getY(i)-.5)*Math.PI
    attr.setY(i,clamp((362+elevation*652)/1024,.0005,.999))
  }
  const dome=kit.mesh(kit.object,sky,kit.unlit(tint,{map,side:BackSide,fog:false,depthWrite:false}),0,level,0)
  dome.renderOrder=-2
  if (!lake) return ()=>{}
  const clock=new Vector4(0,dome.material.color.r,dome.material.color.g,dome.material.color.b)
  const material=kit.own(await makeMaterial({
    renderer, name:'fyWater', uniforms:{clock}, field:map,
    options:{transparent:false,depthWrite:true,side:DoubleSide},
    glVertex:`
      void main(){
        vLocal=modelMatrix*vec4(position,1.);
        vDetail=vec4(cameraPosition,1.);
        gl_Position=projectionMatrix*viewMatrix*vLocal;
      }`,
    nodeVertex:({vec4,positionWorld,cameraPosition})=>({
      point:vec4(positionWorld,1),detail:vec4(cameraPosition,1)
    }),
    body:`
      vec3 ray = localPos.xyz-detail.xyz;
      float time = clock.x;
      float d = length(ray.xz);
      vec2 at = localPos.xz;
      float turn = atan2(ray.z,-ray.x)*0.15915494;
      float elevation = atan2(-ray.y,d);
      float bend = sin(at.x*.88 + at.y*2.35 + time) + sin(at.x*1.14 - at.y*4.83 - time*1.8);
      float broad = sin(at.x*2.3+at.y*8.6+time*1.54+bend)*.72 + sin(at.y*16.8+at.x*4.3-time*2.1)*.52;
      // Filter the two capillary scales separately. At grazing angles a
      // pixel can span several crests, especially behind a translucent tip.
      float footprint=max(length(dFdx(at)),length(dFdy(at)));
      float fine = sin(at.y*42.1 + at.x*6.28 + broad*3.1 + time*2.21) * (1.0-smoothstep(.019,.071,footprint));
      fine = fine+sin(at.y*91.0 - at.x*4.18 - time*3.14 +bend*3.0)*(1.0-smoothstep(.006,.036,footprint));
      float amplitude=1.0-smoothstep(.026,.193,footprint);
      float slope=(bend*.449+broad*(.369+.463*amplitude)+fine*.34)*.0131;
      vec2 lookup = vec2(turn+slope*.19,0.355 + abs(elevation*.637 + slope));
      float mip=clamp(2.17+log2(1.0+footprint*18.0),2.17,5.41);
      vec3 reflected=fieldAt(lookup,mip).rgb*clock.yzw;
      float fresnel = 0.34 + 0.59*pow(1.0-clamp(elevation,0.0,1.0),3.7);
      vec3 water = mix(vec3(0.002,0.009,0.019),reflected,fresnel);
      float sky=smoothstep(.372,.482,lookup.y);
      water=water+vec3(.003,.007,.012)*sky*(.36+.64*amplitude);
      return vec4(water*(.97+slope*6.37),1.0);
    `
  }))
  const plane=kit.mesh(kit.object,new PlaneGeometry(range*1.86,range*1.86),material,0,level,0)
  plane.rotation.x=-Math.PI*.5
  return t=>{clock.x=t}
}
