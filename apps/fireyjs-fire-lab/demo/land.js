import {
  BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, IcosahedronGeometry,
  PlaneGeometry, Vector3, RepeatWrapping, TextureLoader, SRGBColorSpace
} from 'three'
import { clamp, mix, periodic, random, smooth, TAU } from '../src/math.js'
import { pixels } from '../src/workshop.js'
import { bowlFeet, ventLight } from '../src/hearths.js'
import { distant } from './horizon.js'
import { conifers } from './pines.js'

export function groundMaterial(kit, tile=3, stone=false) {
  return kit.share('earth'+tile+stone,()=>{
    const size=384, noise=periodic(128,6351), rand=random(663)
    const data=pixels(size,(u,v,c)=>{
      const a=noise(u*8,v*8), b=noise(u*32,v*32), d=noise(u*128,v*128)
      const n=(.46*a+.24*b+.3*d)*.73+.27*rand()
      const stripe=1-smooth(.03,.16,Math.abs((u+.3*v+.1*a+.042*b)*8%1-.5))
      const q=stone ? 40 + n*136 + stripe*13 : 12+n*114+smooth(.71,.95,d)*44
      c[0]=q*(stone?1.03:1.04)
      c[1]=q*(stone?1:.86)+b*6
      c[2]=q*(stone?.97:.72)+a*4
    })
    const map=kit.map(data,size,size,true)
    map.repeat.setScalar(tile)
    map.anisotropy=4
    return kit.surface(0xffffff,.91,0,{map,bumpMap:map,bumpScale:stone?.0028:.014,flatShading:stone})
  })
}

export function erodedRock(roughness=.21,detail=2) {
  const g=new IcosahedronGeometry(1,detail), p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const a=1+roughness*(.53*Math.sin(3*x+2*z)*Math.cos(5*y)+.26*Math.sin(8*z+3*y)+.21*Math.sin(13*y+7*x))
    p.setXYZ(i,x*a,y<-.43?-.43+(y+.43)*.49:Math.min(.71,y*a),z*a)
  }
  g.computeVertexNormals()
  return g
}

export function shade(kit,parent,x,y,z,width,depth,alpha=.72) {
  const map=kit.share('shade',()=>kit.map(pixels(96,(u,v,c)=>{
    c[0]=c[1]=c[2]=255
    c[3]=255*(1-smooth(.06,.497,Math.hypot(u-.5,v-.5)))
  }),96,96))
  const m=kit.share('shade'+alpha,()=>kit.unlit(0x08070b,{map,depthWrite:false,transparent:true,opacity:alpha}))
  const plane=kit.mesh(parent,kit.share('plane',()=>new PlaneGeometry(1,1)),m,x,y,z)
  plane.rotation.x=-Math.PI*.5
  plane.scale.set(width,depth,1)
  plane.renderOrder=1
  return plane
}

// The fire ring is close enough to read chipped silhouettes, bedding
// planes, heat staining and contact shadows. Build a single indexed mesh.
export function ringStones(kit,parent,r=.56,rock,quality='balanced',stones=[]){
  const rand=kit.rand,noise=periodic(128,48981)
  const n=15,root=kit.group(parent),indices=[],pos=[],uv=[],colors=[],edges=[]
  const uCount=quality==='preview'?26:quality==='high'?66:46,vCount=Math.round(uCount*.57)
  const tint=new Color(),v=new Vector3()
  for(let i=0;i<n;i++){
    const a=TAU*(i+rand()*.241)/n,d=r*(.922+rand()*.172)
    const h=r*(.104+rand()*.155),w=r*(.191+rand()*.102),l=r*(.128+rand()*.103)
    const x=d*Math.sin(a),z=d*Math.cos(a),angle=a+rand()*.51-.255
    const cs=Math.cos(angle),sn=Math.sin(angle)
    const slope=rand()*.493-.247,side=rand()*.518-.259,cap=.484+rand()*.428
    const freq=2.7+rand()*2.9,offset=rand()*90,tilt=.02+rand()*.62
    const cut=.62+rand()*.36,split=rand()*TAU
    const u0=rand(),v0=rand()
    tint.setHSL(.042+rand()*.08,.041+rand()*.19,.39+.399*rand())
    for(let j=0;j<=vCount;j++){
      const lat=Math.PI*(j/vCount-.5),y=Math.sin(lat),width=Math.cos(lat)
      for(let k=0;k<=uCount;k++){
        const lon=TAU*(k%uCount)/uCount
        const u=Math.sin(lon)*width,f=Math.cos(lon)*width
        const fold=noise(u*1.35+offset-1.6*y,f*1.69+y)
        const rough=noise(5.1*u+offset+f,4.23*y+3.1*f)
        const grain=noise(13*u+9*f+offset,18*y+f)
        const band=y+u*tilt-f*.11+fold*.08
        const shales=Math.sin(band*freq*2.9+offset)
        const brash=noise(band*18+offset,u*2.1-f*2.7)
        const bevel=1/Math.pow(Math.abs(u)**3.4+Math.abs(f)**3.4+Math.abs(y)**3.4,1/3.4)
        const clampEdge=1/Math.max(1,(Math.cos(split)*u+Math.sin(split)*f+y*.34)/cut)
        const radius=Math.min(clampEdge*1.07,bevel)*(1+.314*(fold-.5)+.116*(rough-.5)+.05*(grain-.5)+.024*shales+.072*(brash-.5))
        const px=u*w*radius,pz=f*l*radius
        const block=Math.min(y*radius,cap+.07*fold+.049*rough+.066*u)
        const py=h*(.583+block+slope*u+side*f)
        const surf=pos.length/3
        pos.push(x+cs*px+sn*pz,py,z-sn*px+cs*pz)
        uv.push(u0+1.00*k/uCount+fold*.024,v0+.48*j/vCount+.017*fold)
        const contact=.19+.81*smooth(-.004,h*.82,py)
        const soot=1-smooth(.25,.87,-f+rough*.314+y*.083)*(.78-.23*fold)
        const stain=(.79+.41*rough+.089*shales+.084*grain)*contact*soot
        colors.push(tint.r*stain,tint.g*stain,tint.b*stain)
        if(k===uCount)edges.push([surf-k,surf])
        if(k&&j){
          const prev=surf-uCount-1
          if(j!==1)indices.push(prev-1,prev,surf)
          if(j!==vCount)indices.push(prev-1,surf,surf-1)
        }
      }
    }
    stones.push({x,z,w:w*.933,h:h*(.573+cap)})
    shade(kit,root,x,.003,z,w*3.89,l*3.41,.84).rotation.z=-a
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const normal=geo.attributes.normal,q=new Vector3()
  for(const [a,b] of edges){
    v.fromBufferAttribute(normal,a).add(q.fromBufferAttribute(normal,b)).normalize()
    normal.setXYZ(a,v.x,v.y,v.z)
    normal.setXYZ(b,v.x,v.y,v.z)
  }
  const surface=rock?kit.surface(0xece7e1,.803,.037,{map:rock,bumpMap:rock,bumpScale:.0026,vertexColors:true}):groundMaterial(kit,1,true)
  const rocks=kit.mesh(root,geo,surface)
  rocks.name='Hearth • gneiss'
  rocks.castShadow=quality!=='preview'
  return root
}

// A spruce is a solid stem and a collection of irregular, downward-facing
// branches with folded side sprays. It is shared by the close shore and
// the moving front. Only instance transforms and tints change during a fire.
export function spruce(seed=134,detail=1) {
  const rand=random(seed), positions=[], colors=[]
  function triangle(a,b,c,red,green,blue) {
    positions.push(...a,...b,...c)
    const l=.68+rand()*.46
    for(const f of [.68,l,1])colors.push(red*f,green*f,blue*f)
  }
  const rings=detail===2?24:detail===1?17:detail===0?11:8
  const sides=detail<0?4:8
  for(let i=0;i<sides;i++){
    const a=i/sides*TAU,b=a+TAU/sides
    const l=[Math.cos(a)*.016,0,Math.sin(a)*.016],r=[Math.cos(b)*.016,0,Math.sin(b)*.016]
    const t=[Math.cos(a)*.003,.94,Math.sin(a)*.003],w=[Math.cos(b)*.003,.94,Math.sin(b)*.003]
    triangle(l,t,r,.19,.111,.063)
    triangle(r,t,w,.24,.14,.08)
  }
  for(let j=0;j<rings;j++) {
    const t=j/rings, y=.175+t*.83, count=3+Math.floor(rand()*4)
    for(let i=0;i<count;i++){
      const a=j*2.39+TAU*(i+rand()*.3)/count
      const x=Math.cos(a), z=Math.sin(a)
      const radius=(.025+.195*(1-t))*(1-rand()*.4)
      const drop=radius*(.21+rand()*.44)-t*.017
      const spread=radius*(.23+rand()*.28), q=.69+rand()*.51
      const base=[0,y,0], tip=[x*radius,y-drop+.021,z*radius]
      const middle=[x*radius*.69,y-drop*.95,z*radius*.69]
      const left=[middle[0]-z*spread,middle[1]-.015,middle[2]+x*spread]
      const right=[middle[0]+z*spread,middle[1]-.017,middle[2]-x*spread]
      const b=.036+.057*q, g=.074+.085*q,r=.023+.04*q
      if(detail<0){
        triangle(base,left,right,r,g,b)
        continue
      }
      triangle(base,left,middle,r,g,b)
      triangle(base,middle,right,r,g,b)
      triangle(left,tip,middle,r,g,b)
      triangle(middle,tip,right,r,g,b)
      const branchlets=detail===2?9:detail===1?4:0
      for(let k=0;k<branchlets;k++){
        const s=(k+.42)/branchlets
        const reach=spread*(1.12-.63*s)*(.68+rand()*.51)
        const start=[x*radius*s,y-drop*s,z*radius*s]
        const mid=[x*radius*(s+.24),y-drop*s-.037,z*radius*(s+.24)]
        for(const sign of [-1,1]){
          const end=[mid[0]+z*reach*sign,mid[1]-.053*rand(),mid[2]-x*reach*sign]
          triangle(start,end,mid,r*.82,g*.83,b*.86)
        }
      }
    }
  }
  const geom=new BufferGeometry()
  geom.setAttribute('position',new Float32BufferAttribute(positions,3))
  geom.setAttribute('color',new Float32BufferAttribute(colors,3))
  geom.computeVertexNormals()
  return geom
}

// The root stays embedded. Two travelling modes and a steady lean bend
// the upper halves in the same gust as the fire, with no vertex uploads.
function meadow(kit,heightAt,preview) {
  const {rand} = kit
  const p=[],colors=[],index=[],lean=[],sine=[],cosine=[]
  const n=5290
  for(let i=0;i<n;i++){
    const a=TAU*rand(),r=.822+rand()**1.39*5.45
    const x=Math.sin(a)*r,z=Math.cos(a)*r,y=heightAt(x,z)
    if(y<-.12||(z>.16&&Math.abs(x)<.281&&r<2.1)||Math.sin(x*5.2+Math.cos(z*4))+Math.sin(z*11.7+x*.33)<-.75)continue
    const blades=3+Math.floor(rand()*5),h=(.034+rand()**2*.143)*(z>.1&&r<3?.487:1)
    const warm=rand()**3
    for(let j=0;j<blades;j++){
      const angle=rand()*TAU,u=Math.cos(angle),v=Math.sin(angle)
      const l=h*(.62+.49*rand()),w=.0022+rand()*.0039,bend=.008+rand()*Math.min(.075,1.14*l)
      const green=(.42+rand()*.42)
      if((preview&&i%3===0)||(z>.38&&i%4===0))continue
      const sx=x+u*.026,sz=z+v*.026
      const root=heightAt(sx,sz)-.012
      const base=p.length/3,phase=sx*4.52+sz*.83+1.23*Math.sin(sz*3.19+sx)+.23*u
      const waveX=Math.cos(phase),waveZ=Math.sin(phase)
      for(let k=0;k<5;k++){
        const upper=k===4,middle=k===2||k===3
        const reach=upper?1:middle?.32:0
        const width=upper?0:(k%2?1:-1)*w*(middle?.644:1)
        const height=upper?l:middle?l*.644:0
        const arc=reach*bend
        p.push(sx+u*arc+v*width,root+height+(k<2?0:.012),sz+v*arc-u*width)
        const q=green*(upper?1.19:middle?.94:.465)
        colors.push((.128+.174*warm)*q,(.171+.081*warm)*q,(.064+.051*warm)*q)
        if(!preview){
          const wind=l*reach
          lean.push(wind,0,0)
          sine.push(wind*waveX,-wind*.16*waveZ,wind*.23*waveZ)
          cosine.push(wind*waveZ,wind*.16*waveX,-wind*.23*waveX)
        }
      }
      index.push(base,base+1,base+2,base+2,base+1,base+3,base+2,base+3,base+4)
    }
  }
  const g=new BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position',new Float32BufferAttribute(p,3))
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  const normal=g.attributes.normal
  for(let i=0;i<normal.count;i++){
    normal.setY(i,normal.getY(i)*.42+.42)
  }
  g.normalizeNormals()
  if(!preview){
    g.morphTargetsRelative=true
    g.morphAttributes.position=[lean,sine,cosine].map(data=>new Float32BufferAttribute(data,3))
  }
  // Backlit dry grass transmits some of the hearth and sky light.
  const mesh=kit.mesh(kit.object,g,kit.surface(0xe0deb9,1,0,{side:DoubleSide,vertexColors:true,emissive:0x19140e}))
  return (time,wind,power)=>{
    mesh.material.emissiveIntensity=.33+.73*clamp(power)
    if(preview)return
    const flex=mesh.morphTargetInfluences
    const phase=time*2.868+.79*Math.sin(time*1.17)
    const push=Math.sign(wind)*Math.sqrt(Math.abs(wind))
    flex[0]=wind+.11*push
    flex[1]=.219*push*Math.sin(phase)
    flex[2]=-.219*push*Math.cos(phase)
  }
}

// Root buttresses are continuous with the trunk and meet the height
// field at their actual lateral coordinates. Variation is strongest near
// the duff, where a hard cylinder-ground join would catch the silhouette.
function shoreTrunks(kit,sites,heightAt){
  const pos=[],uv=[],colors=[],index=[]
  const noise=periodic(128,8561),rand=random(844)
  const rows=[-.23,.0,.13,.29,.49,.79,1.21,1.9,3.2,6,9,13,19,25,32,41]
  const n=64
  for(const [x,z,r] of sites){
    const offset=rand()*31,lean=(rand()-.5)*.084
    const base=heightAt(x,z)
    const strands=Array.from({length:6},(_,i)=>[TAU*(i+rand()*.65)/6,.57+rand(),.69+rand()*.59])
    for(const [j,h] of rows.entries()){
      const rise=h*r
      for(let k=0;k<=n;k++){
        const a=TAU*(k%n)/n
        const ca=Math.cos(a),sa=Math.sin(a)
        let root=0
        for(const [direction,size,width] of strands){
          const arc=Math.cos(a-direction+Math.sin(h*.46+offset)*.096)
          root+=size*Math.exp((arc-1)*21/width)
        }
        const outer=noise(ca*5+offset,sa*6+h*.22)
        const fine=noise(ca*15+offset+h*.51,sa*16+h*.35)
        const roll=noise(ca*2+offset,sa*1.6+h*.15)
        const flare=(.23+1.37*root)*Math.exp(-1.64*Math.max(0,h))
        const size=r*(1+flare+.36*(roll-.5)+.158*(outer-.5)+.095*(fine-.5)-.013*h)
        const u=x+ca*size+rise*lean,v=z+sa*size
        const ground=mix(heightAt(u,v),base,smooth(.05,1.43,h))
        const id=pos.length/3
        pos.push(u,ground+rise,v)
        uv.push(2*k/n+offset+.031*roll,h*.269+.137*outer)
        const tone=(.47+.63*fine+.42*outer)*(.24+.76*smooth(-.21,.82,h))
        const moss=(1-smooth(.05,2.4,h))*smooth(.32,.54,roll)
        colors.push(tone*(.148-.031*moss),tone*(.093+.042*moss),tone*(.076+.008*moss))
        if(j&&k){
          const last=id-n-1
          index.push(last-1,id-1,last,id-1,id,last)
        }
      }
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.setIndex(index);geo.computeVertexNormals()
  const bark=kit.map(pixels(256,(u,v,c)=>{
    const a=2.69*noise(u*8,v*4)+.74*noise(u*16,v*8)
    const f=.38*noise(u*32+a,v*8)+.31*noise(u*64+a*2,v*16)+.31*noise(u*128,v*32)
    const light=84+137*f+33*rand()
    c[0]=light;c[1]=light;c[2]=light
  }),256,256,true)
  const tree=kit.mesh(kit.object,geo,kit.surface(0xe4ddca,.95,0,{map:bark,bumpMap:bark,bumpScale:.0046,vertexColors:true}))
  tree.name='Lakeshore firs'
}

// Low-angle firelight is occluded by individual stones. Cache which
// three can cover each nearby point. Only their penumbra moves with the
// centre of combustion. A resting or distant ground patch needs no work.
function ringLight(mesh,stones){
  const {color,position}=mesh.geometry.attributes
  const samples=[]
  const n=stones.length
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),z=position.getZ(i),r=Math.hypot(x,z)
    if(r<.535||r>2.65)continue
    const j=Math.round(n*Math.atan2(x,z)/TAU)+n
    const blend=smooth(.535,.724,r)*(1-smooth(1.69,2.65,r))
    samples.push({x,z,y:position.getY(i),i,j,value:color.getX(i),blend})
  }
  color.setUsage(DynamicDrawUsage)
  const first=samples[0].i
  let px,pz,py,power
  return (drive,center,remaining)=>{
    const x=clamp(1.41*center.x,-.202,.202)
    const z=clamp(1.41*center.z,-.202,.202)
    const h=(.088+.831*center.y)*(.63+.37*remaining)
    const amount=clamp(drive,0,1.26)
    if(x===px&&z===pz&&h===py&&amount===power)return
    px=x;pz=z;py=h;power=amount
    for(const s of samples){
      const vx=s.x-x,vz=s.z-z
      const inv=1/Math.sqrt(vx*vx+vz*vz)
      let cover=0
      for(let j=s.j-1;j<=s.j+1;j++){
        const stone=stones[j%n]
        const dx=stone.x-x,dz=stone.z-z
        const reach=(dx*vx+dz*vz)*inv*inv
        if(reach>1.035)continue
        const side=Math.abs(dx*vz-dz*vx)*inv
        const distance=(1-reach)*.115
        const gap=stone.w-side
        const depth=stone.h-(h+(s.y-h)*reach)
        const soft=.029+distance
        cover=Math.max(cover,smooth(-soft,soft,gap)*smooth(-soft,soft,depth))
      }
      const pulse=s.blend*amount
      const lit=s.value*(1+pulse*(.227-.853*cover))
      color.setXYZ(s.i,lit*(1+.213*pulse),lit*(1+.091*pulse),lit)
    }
    color.clearUpdateRanges()
    color.addUpdateRange(first*3,3*(samples.at(-1).i-first+1))
    color.needsUpdate=true
  }
}

// Small elongated pools of light from the lower row of punched holes.
function ventSpill(kit,noise) {
  const size=256
  const map=kit.map(pixels(size,(u,v,c)=>{
    const x=(u-.5)*1.44,z=(v-.5)*1.44
    const radius=Math.hypot(x,z)
    const vent=Math.atan2(x,z)*16/TAU
    const delta=vent-Math.round(vent)
    const band=.259+.261*smooth(.28,.65,radius)
    const along=smooth(.301,.348,radius)*(1-smooth(.339,.61,radius))
    const grain=.49+.46*noise(62*x,62*z)+.27*noise(x*267,z*267)
    const glow=along*(1-smooth(.012,band,Math.abs(delta)))
    const angle=Math.round(vent)*TAU/16
    const variation=.119+.87*smooth(.073,.841,noise(Math.cos(angle)*8,Math.sin(angle)*8))
    c[0]=255;c[1]=205;c[2]=141;c[3]=255*grain*glow*variation
  }),size,size)
  const m=kit.unlit(0xfc6b16,{map,transparent:true,opacity:0,depthWrite:false})
  const spill=kit.mesh(kit.object,new PlaneGeometry(1.44,1.44),m,0,.0013,0)
  spill.rotation.x=-Math.PI*.5
  spill.renderOrder=2
  return (time,glow,pulse)=>{
    m.opacity=Math.min(.283,.064*ventLight(time,glow,pulse))
    spill.visible=m.opacity>.0005
  }
}

export async function lakeCamp(kit,renderer,{fixture='campfire',quality='balanced',sky='lake'}={}) {
  const ring=fixture==='campfire'||fixture==='embers'
  const bowl=fixture==='brazier',barrel=fixture==='barrel'
  const {rand}=kit, noise=periodic(128,347)
  const water=await distant(kit,renderer,{name:sky})
  const heightAt=(x,z)=>{
    const r=Math.hypot(x,z)
    const bank=-3.63-.23*x-.64*noise(x*.84+8,0)
    const h=.025*(noise(x*5.7,z*5.7)-.5)+.22*(noise(x*.52,z*.52)-.5)
    return smooth(.73,1.3,r)*(h+.56*smooth(3,10,r))-1.72*(1-smooth(bank-1.75,bank,z))
  }
  const g=new PlaneGeometry(24,22,196,180), p=g.attributes.position
  const colors=[]
  g.rotateX(-Math.PI/2)
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)/12,v=p.getZ(i)/11
    const x=12*u*(.348+.652*Math.abs(u)),z=11*v*(.348+.652*Math.abs(v))
    const r=Math.hypot(x,z)
    p.setXYZ(i,x,heightAt(x,z),z)
    g.attributes.uv.setXY(i,.5+x/24,.5-z/22)
    const a=Math.atan2(x,z)
    const petals=.7+.3*Math.cos(a*15.0)
    const occlusion=ring?smooth(.39,.55,r)*(1-smooth(.62,.95+.24*petals,r))*(.68+.21*petals):
      barrel?.97*(1-smooth(.273,.462,r)):
      bowl?.904*(1-smooth(.113,.571,r)):0
    const light=(1-occlusion)*(.44+.44*noise(x*1.7,z*1.7))*(1-smooth(1.3,4,r)*.7)
    colors.push(light,light,light)
  }
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  const [loam,gneiss]=await Promise.all([
    new TextureLoader().loadAsync(new URL('./loam.webp',import.meta.url).href),
    new TextureLoader().loadAsync(new URL('./gneiss.webp',import.meta.url).href)
  ])
  for(const map of [loam,gneiss]){
    kit.own(map)
    map.colorSpace=SRGBColorSpace
    map.wrapS=map.wrapT=RepeatWrapping
    map.anisotropy=quality==='high'?8:4
  }
  loam.repeat.set(14.55,13.33)
  const soil=kit.surface(0xe4dddf,.874,.028,{map:loam,bumpMap:loam,bumpScale:.011,vertexColors:true})
  const ground=kit.mesh(kit.object,g,soil)
  const stones=[]
  if (ring) ringStones(kit,kit.object,.548,gneiss,quality,stones)
  const project=ring&&quality!=='preview'?ringLight(ground,stones):null
  if(bowl)for(const [x,z] of bowlFeet){
    shade(kit,kit.object,x*.321,.0019,z*.321,.181,.181,.926)
  }
  const scatter=barrel?ventSpill(kit,noise):null
  if(fixture==='torch'){
    const bronze=kit.surface(0x756449,.48,.6)
    kit.lathe(kit.object,bronze,[[.045,0],[.041,.007],[.036,.016],[.034,.039],[.028,.04],[.027,0]])
    shade(kit,kit.object,0,.003,0,.31,.29,.88)
  }
  const grit=kit.surface(0xe4dddf,.904,0,{map:gneiss})
  kit.instances(kit.object,erodedRock(.24,1),grit,926,(o,i,tint)=>{
    const a=TAU*rand(),r=.43+rand()**1.71*4.25
    const x=r*Math.sin(a), z=r*Math.cos(a)
    const size=.004+.024*rand()**3+.081*smooth(1.09,2.14,r)*rand()**7
    o.position.set(x,heightAt(x,z)-.003+size*.22,z)
    o.scale.set(size,.55*size,size*(.59+rand()*.49))
    o.rotation.set(rand()*.52,a,rand()*.3)
    tint.setHSL(.08,.14,.09+.48*rand())
  })
  const sway=meadow(kit,heightAt,quality==='preview')
  const positions=[]
  for(let i=0;i<116;i++){
    const a=TAU*rand(), r=6.9+rand()*4.1
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    if(z<-.29*x-3.08 || (z<0&&Math.abs(x)<2.06))continue
    positions.push([x,heightAt(x,z)-.079,z,3.8+rand()*7.2])
  }
  positions.push([-3.96,-.2,-2.14,6.6],[-4.18,-.34,-2.34,8.6],[4.18,-.2,-2.67,6.55],[4.4,-.17,-2.56,8.6])
  conifers(kit,positions,{rings:quality==='preview'?10:17})
  shoreTrunks(kit,[[-4.1,-.95,.208],[4.92,-2.04,.186],[4.41,-.5,.257],[-5.27,.14,.227]],heightAt)
  return (time,camera,power,hue,drift,drive,center,remaining=1)=>{
    water(time)
    sway(time,drift,power*drive)
    if(project&&center)project(power*drive,center,remaining)
    if(scatter)scatter(time,power,drive)
  }
}
