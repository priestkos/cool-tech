import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute,
  DynamicDrawUsage, FogExp2, PlaneGeometry, RepeatWrapping, SRGBColorSpace
} from 'three'
import { clamp, random, periodic, smooth, TAU } from '../src/math.js'
import { createFireFront } from '../src/spread.js'
import { createFire } from '../src/fire.js'
import { createFireArea } from '../src/area.js'
import { batchRigid } from '../src/batch.js'
import { metal, stipple } from '../src/workshop.js'
import { conifers, topple } from './pines.js'
import { distant } from './horizon.js'
import { groundMaterial, spruce } from './land.js'

function townTextures(kit) {
  function sheet(draw) {
    const canvas=document.createElement('canvas')
    canvas.width=384;canvas.height=384
    const ctx=canvas.getContext('2d')
    draw(ctx)
    const map=kit.own(new CanvasTexture(canvas))
    map.colorSpace=SRGBColorSpace
    map.anisotropy=4
    return map
  }
  const walls=sheet(p=>{
    p.fillStyle='#efe1c9';p.fillRect(0,0,384,384)
    for(let i=0;i<18000;i++){
      p.fillStyle='rgba(103,64,46,'+kit.rand()*.23+')'
      p.fillRect(kit.rand()*384,kit.rand()*384,1+kit.rand()*6,1+kit.rand()*3)
    }
    for(let j=0;j<3;j++){
      const y=j*128
      p.fillStyle='#594941'
      p.fillRect(0,y,384,9)
      p.fillRect(0,y+12,384,3)
      p.fillRect(0,y,9,128)
      p.fillRect(375,y,9,128)
      for(let i=0;i<3;i++){
        const x=i*111+81
        p.fillStyle='#574637';p.fillRect(x-35,y+21,70,94)
        p.fillStyle='#191920';p.fillRect(x-29,y+27,58,81)
        p.fillStyle='#ac9c90';p.fillRect(x-41,y+112,82,5)
      }
    }
    // Dark lintels, flaking limewash, a recessed door and the shadow
    // under the projecting cornice are legible at street distance.
    for(const y of [0,128,256]){
      const shadow=p.createLinearGradient(0,y,0,y+48)
      shadow.addColorStop(0,'rgba(23,16,13,.83)')
      shadow.addColorStop(1,'rgba(41,32,28,0)')
      p.fillStyle=shadow;p.fillRect(0,y,384,54)
      for(const x of [81,192,303]){
        p.fillStyle='#342621';p.fillRect(x-43,y+16,86,7)
        p.fillStyle='#9a8573';p.fillRect(x-43,y+13,86,4)
        p.fillStyle='#392d28';p.fillRect(x-34,y+112,68,6)
        p.fillStyle='#b69273';p.fillRect(x-39,y+110,78,3)
      }
    }
    const foot=p.createLinearGradient(0,283,0,384)
    foot.addColorStop(0,'rgba(25,18,24,0)');foot.addColorStop(1,'rgba(25,18,24,.81)')
    p.fillStyle=foot;p.fillRect(0,283,384,101)
    p.fillStyle='#594237';p.fillRect(148,274,88,110)
    p.fillStyle='#211c21';p.fillRect(157,282,70,102)
    p.fillStyle='#392922';p.fillRect(162,290,25,87);p.fillRect(196,290,25,87)
    p.fillStyle='#6b5347';p.fillRect(157,321,70,6)
    p.fillStyle='#342723';p.fillRect(138,265,108,11)
  })
  const roof=sheet(p=>{
    for(let j=0;j<23;j++){
      for(let i=0;i<27;i++){
        const x=(i-1)*15+(j%2)*7.5,y=j*17
        const hue=119+kit.rand()*57
        p.fillStyle='rgb('+hue+', '+(.81*hue)+', '+(.71*hue)+')'
        p.fillRect(x,y,15,17)
        p.fillStyle='rgba(18,19,30,.46)';p.fillRect(x+12,y,3,17);p.fillRect(x,y+15,15,2)
      }
    }
  })
  const pane=sheet(p=>{
    p.fillStyle='#18121a';p.fillRect(0,0,384,384)
    for(let j=0;j<3;j++)for(let i=0;i<2;i++){
      p.fillStyle='#ffe2a6';p.fillRect(i*192+13,j*128+11,166,107)
      const shade=p.createLinearGradient(0,0,334,384)
      shade.addColorStop(0,'rgba(255,235,195,.21)');shade.addColorStop(1,'rgba(82,34,13,.72)')
      p.fillStyle=shade;p.fillRect(i*192+13,j*128+11,166,107)
      p.fillStyle='rgba(255,255,255,.5)';p.fillRect(i*192+13,j*128+11,7,107)
    }
  })
  const setts=sheet(p=>{
    const roll=random(kit.seed+73)
    p.fillStyle='#534e49';p.fillRect(0,0,384,384)
    for(let j=0;j<24;j++)for(let i=-1;i<16;i++){
      const x=24*i+12*(j%2),y=16*j
      const shade=118+76*roll()
      p.fillStyle='rgb('+shade+','+shade+','+shade+')'
      p.fillRect(x+1,y+1,23,15)
      p.fillStyle='rgba(16,12,16,.22)';p.fillRect(x+1,y+13,23,3)
      p.fillStyle='rgba(250,237,217,.23)';p.fillRect(x+2,y+2,20,1)
    }
    for(let i=0;i<8700;i++){
      p.fillStyle='rgba(64,57,51,'+roll()*.249+')'
      p.fillRect(roll()*384,roll()*384,roll()*6,roll()*3)
    }
  })
  setts.wrapS=setts.wrapT=RepeatWrapping
  return {walls,roof,pane,setts}
}

function gableRoof(hip=.055) {
  const pos=[],uv=[],ix=[]
  function face(a,b,c,d) {
    const k=pos.length/3
    pos.push(...a,...b,...c)
    uv.push(0,0,1,0,d?1:.5,1)
    ix.push(k,k+1,k+2)
    if(d){pos.push(...d);uv.push(0,1);ix.push(k,k+2,k+3)}
  }
  for(const s of [-1,1]){
    face([-.54,0,.54*s],[.54,0,.54*s],[.54-hip,1,0],[hip-.54,1,0])
    face([.54*s,0,-.54],[.54*s,0,.54],[(.54-hip)*s,1,0])
  }
  const g=new BufferGeometry()
  g.setIndex(ix)
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}

// A tile roof folds along spans of rafters, with different slopes on the
// two sides of the ridge. Static position and damage thresholds are baked
// once. Only burning spans need their height and colour updated.
function roofDeck(kit,houses,map){
  const rand=random(kit.seed+1813),axis=random(kit.seed+615)
  const indices=[],pos=[],uv=[],node=[]
  for(const h of houses){
    h.flip=axis()<.41
    const hip=.021+rand()**2*.251,breach=.14+rand()*.72,lean=rand()-.5
    h.roofStart=node.length
    const ridge=Array.from({length:11},(_,i)=>{
      const d=Math.abs(i*.1-breach)
      const delay=h.fracture-.174+.63*d+.052*rand()
      const broken=.018+.393*smooth(.107,.67,d)*rand()
      return {delay,broken}
    })
    function vertex(u,v,s,k){
      const x=(u-.5)*(1.078-hip*2*v),z=.539*s*(1-v)
      const q=rand()
      const along=ridge[k],fall=1-v
      const delay=along.delay+fall*(.178+lean*s*.266+.161*q)
      const broken=along.broken+fall*.078*(q-.5)
      const index=node.length
      node.push({v,q,delay,broken,light:.666+.333*v})
      pos.push(h.x+(h.flip?z:x)*h.w,h.h-.024+v*h.r,h.z+(h.flip?-x:z)*h.d)
      uv.push(u,v)
      return index
    }
    const add=(a,b,c,flip)=>flip?indices.push(c,b,a):indices.push(a,b,c)
    for(const s of [-1,1]){
      const base=node.length
      for(let j=0;j<=4;j++)for(let i=0;i<=10;i++){
        const a=vertex(i*.1,j*.25,s,i)
        if(i&&j){
          add(a-12,a-11,a,s<0);add(a-12,a,a-1,s<0)
        }
      }
      // Connect the gables to the very same eave and ridge samples.
      if(s>0)for(const edge of [0,10]){
        const start=node.length
        for(let i=0;i<=4;i++)for(const side of [0,1]){
          const src=base+edge+11*(i-5*side)
          node.push(node[src])
          pos.push(pos[src*3],pos[src*3+1],pos[src*3+2])
          uv.push(side?1-i*.125:i*.125,i*.25)
        }
        for(let i=0;i<4;i++){
          const a=start+2*i
          add(a,a+1,a+3,edge===0)
          if(i<3)add(a,a+3,a+2,edge===0)
        }
      }
    }
    h.roofEnd=node.length
  }
  const geo=new BufferGeometry(),p=new Float32BufferAttribute(pos,3),color=new Float32BufferAttribute(new Float32Array(pos.length),3)
  p.setUsage(DynamicDrawUsage);color.setUsage(DynamicDrawUsage)
  geo.setIndex(indices)
  geo.setAttribute('position',p);geo.setAttribute('color',color)
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  const shingle=kit.surface(0xe4c3a7,.714,.043,{map,side:DoubleSide,bumpMap:map,bumpScale:.031,vertexColors:true,flatShading:true})
  const mesh=kit.mesh(kit.object,geo,shingle)
  mesh.name='Weathered tiles'
  let dirty=false,changed=false
  function burn(h,char,heat,bounce){
    const previous=h.roofChar,red=h.roofHeat
    const hot=heat*.64+bounce
    if(char===previous&&red===hot)return
    h.roofChar=char;h.roofHeat=hot
    changed=true
    if(char!==previous)dirty=true
    const end=h.roofEnd
    for(let i=h.roofStart;i<end;i++){
      const n=node[i]
      const scorch=smooth(n.delay-.126,n.delay+.181,char)
      const collapse=smooth(n.delay+.137,n.delay+.193+.038*n.q,char)
      if(char!==previous){
        const lift=n.v*(1-(.24*scorch+(.834-n.broken)*collapse))
        p.setY(i,h.h-.024+lift*h.r)
      }
      const lit=n.light*(1-.906*scorch)*(.88+.19*n.q)
      const glow=hot*(1-.73*scorch)*(.39+.37*n.v)
      color.setXYZ(i,h.tile.r*lit+glow*1.25,h.tile.g*lit+glow*.21,h.tile.b*lit+glow*.034)
    }
  }
  return {burn,finish(){
    if(changed)color.needsUpdate=true
    if(dirty)p.needsUpdate=true
    dirty=changed=false
  }}
}

function town(kit,houses,front,sites,spill) {
  const maps=townTextures(kit)
  const plaster=kit.surface(0xe4d8c6,.82,.018,{map:maps.walls})
  const tile=kit.surface(0xbb826a,.67,.085,{map:maps.roof,side:DoubleSide,bumpMap:maps.roof,bumpScale:.061})
  const glass=kit.unlit(0xffffff,{map:maps.pane})
  const cube=new BoxGeometry()
  const main=kit.instances(kit.object,cube,plaster,houses.length,(o,i,col)=>{
    const h=houses[i]
    o.position.set(h.x,h.h*.5,h.z)
    o.scale.set(h.w,h.h,h.d)
    col.copy(h.color)
  })
  const orientation=random(kit.seed+615)
  const roofs=roofDeck(kit,houses,maps.roof)
  const stack=kit.surface(0x75655f,.81)
  const brick=kit.surface(0x995f43,.814,0,{map:stipple(kit)})
  const stacks=kit.instances(kit.object,cube,brick,houses.length*3,(o,i,tint)=>{
    const h=houses[Math.floor(i/3)],k=i%3
    if(!k){
      h.shaft=orientation()<.55?1:-1
      h.stackHeight=.674+.593*orientation()
      h.long=(.086+.219*orientation())*h.shaft
    }
    const off=h.flip?.174:h.long,side=h.flip?-h.long:.174
    const top=h.h+.782*h.r+h.stackHeight*.63
    o.position.set(h.x+h.w*off,top-[h.stackHeight*.51,.147,.033][k],h.z+h.d*side)
    const w=[.31,.407,.372][k]
    o.scale.set(w,[h.stackHeight,.121,.09][k],w*1.25)
    tint.setScalar(h.tint*(k===2?.37:1.04))
  })
  const stackRest=stacks.instanceMatrix.array.slice()
  const eaves=kit.instances(kit.object,cube,stack,houses.length,(o,i,tint)=>{
    const h=houses[i]
    o.position.set(h.x,h.h-.058,h.z)
    o.scale.set(h.w*1.057,.132,h.d*1.057)
    tint.setScalar(h.tint*.47)
  })
  const lit=[]
  for(let i=0;i<houses.length;i++){
    for(const sign of [-1,1,-2,2]) for(let row=0;row<3;row++)for(let j=0;j<3;j++){
      if(kit.rand()<(Math.abs(sign)===1?.37:.64))continue
      const room=kit.rand()>.82?.22+kit.rand()*.91:.012
      if(row||j!==1)lit.push([i,sign,row,j,room])
    }
  }
  const windows=kit.instances(kit.object,cube,glass,lit.length,(o,i)=>{
    const [j,sign,row,k]=lit[i],h=houses[j]
    const end=Math.abs(sign)===2
    o.position.set(h.x+h.w*(end?sign*.2506:(k-1)*.289),h.h*((row+.46)/3),h.z+h.d*(end?(k-1)*.289:sign*.5012))
    o.scale.set(end?.024:h.w*.146,h.h*.193,end?h.d*.146:.024)
  })
  const ventRand=random(kit.seed+482)
  for(const h of houses)h.bay=ventRand()>.47?1:-1
  const windowsM=windows.instanceMatrix.array
  for(let i=0;i<lit.length;i++){
    const [j,sign,row]=lit[i],h=houses[j]
    if(row!==2||h.opening||h.bay!==Math.sign(sign)||ventRand()<.24)continue
    h.opening=true
    const frontFace=Math.abs(sign)===1
    const a=frontFace?0:sign*.5,b=frontFace?sign:0
    const x=windowsM[i*16+12]+a*.083,z=windowsM[i*16+14]+b*.083
    sites.push({index:h.index,position:[x,h.h*.744,z],tilt:[a*.207,b*.207],
      w:frontFace?h.w*.71:.93,d:frontFace?.93:h.d*.72,h:1.28+h.h*(.25+.32*ventRand())})
  }
  // Light from the gas lanterns pools on the setts. Keep both kerbs
  // interrupted at junctions, including the transverse street.
  const roads=kit.group()
  const paving=kit.surface(0x887d77,.687,.143,{map:maps.setts,bumpMap:maps.setts,bumpScale:.043,vertexColors:true})
  const band=kit.surface(0x685d54,.92,0,{map:stipple(kit)})
  const lantern=kit.unlit(0xffbf73)
  lantern.color.multiplyScalar(2.4)
  const iron=metal(kit,0x35323b)
  const axes=[-10.8,10.8,0]
  const streetSamples=[],streetColors=[]
  for(const x of axes){
    const across=x===0
    const g=new PlaneGeometry(4.23,76,15,168)
    g.rotateX(-Math.PI*.5)
    const p=g.attributes.position
    const c=new Float32BufferAttribute(new Float32Array(p.count*3),3)
    const shift=x>0?1:-1
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getZ(i),lane=Math.round(v/5.1)
      const dx=u-1.6*shift,dz=v-5.1*lane
      const pool=lane&&Math.abs(lane)<=5&&!across?Math.exp(-(dx*dx+dz*dz)*.621):0
      const occlusion=.698-.575*smooth(.691,2.1,Math.abs(u))
      c.setXYZ(i,occlusion+2.6*pool,occlusion+.966*pool,occlusion+.26*pool)
      g.attributes.uv.setXY(i,u*.25,v*.25)
      if(Math.abs(v)<26){
        const location=front.sample(across?v:x+u,across?u:v)
        if(location.inside){
          const {row,column,index}=location
          const a=front.columns,b=front.rows
          const du=location.x/front.cellSize+(a-1)/2-column
          const dv=location.z/front.cellSize+(b-1)/2-row
          const dx=Math.sign(du),dz=a*Math.sign(dv)
          const right=column+dx<0||column+dx>=a?0:dx
          const down=index+dz<0||index+dz>=a*b?0:dz
          streetSamples.push({i,c,index,right,down,u:Math.abs(du),v:Math.abs(dv),occlusion,pool})
        }
      }
    }
    g.setAttribute('color',c);streetColors.push(c)
    const road=kit.mesh(roads,g,paving,x,across?.019:.025,0)
    if(across)road.rotation.y=Math.PI/2
    for(const s of [-1,1])for(const [a,b] of (across?[[-38,-12.56],[-9.04,9.04],[12.56,38]]:[[-38,-1.73],[1.73,38]])){
      const pos=x+s*1.916
      if(across)kit.box(roads,band,(a+b)*.5,.081,pos,b-a,.143,.525)
      else kit.box(roads,band,pos,.081,(a+b)*.5,.525,.143,b-a)
    }
    if(across)continue
    for(let j=-5;j<=5;j++){
      if(j===0)continue
      const z=5.1*j,lamp=x+shift*1.757
      kit.cylinder(roads,iron,lamp,.263,z,.101,.129,.296,9)
      kit.cylinder(roads,iron,lamp,1.3,z,.039,.061,2.6,7)
      kit.cylinder(roads,iron,lamp,2.502,z,.136,.045,.132,7)
      kit.sphere(roads,lantern,lamp,2.69,z,.112,.183,.112,8)
      kit.cylinder(roads,iron,lamp,2.912,z,.014,.194,.154,7)
    }
  }
  batchRigid(kit,roads)
  // Lay out occupied blocks before emitting them. The three through
  // streets stay open and a tower replaces a building on its plot.
  const outskirts=[],towers=kit.group(),plan=random(kit.seed+575)
  const lanes=periodic(64,kit.seed+759),silhouette=random(kit.seed+65)
  const radius=24
  for(let row=-radius;row<=radius;row++)for(let col=-radius;col<=radius;col++){
    if(!row||Math.abs(col)===2||(Math.abs(row)<=5&&Math.abs(col)<=5))continue
    const court=lanes(col*.28,row*.32)
    if(court<.21||plan()<.09)continue
    const x=5.62*col+(plan()-.5)*.49,z=5.65*row+(plan()-.5)*.42
    const w=3.46+plan()*1.14,d=3.31+plan()*1.38
    const h=2.22+court*5.45+plan()**2*4.85
    if(Math.max(Math.abs(row),Math.abs(col))<=12&&silhouette()<.015){
      const steeple=plan()>.44,peak=steeple?5.36:2.37,base=h+4.1
      kit.box(towers,plaster,x,base*.5,z,w,base,w)
      kit.box(towers,stack,x,base-.29,z,w*1.072,.41,w*1.072)
      kit.cylinder(towers,tile,x,base+peak*.5,z,steeple?.09:.96,w*.79,peak,4).rotation.y=Math.PI*.25
      kit.cylinder(towers,iron,x,base+peak+.51,z,.035,.092,1.36,6)
      kit.sphere(towers,lantern,x,base+peak+1.16,z,.088,.088,.088,8)
      continue
    }
    outskirts.push({x,z,h,w,d,turned:plan()>.45,roof:.69+plan()*1.39})
  }
  kit.instances(kit.object,cube,plaster,outskirts.length,(o,i,col)=>{
    const {x,z,h,w,d}=outskirts[i]
    o.position.set(x,h*.5,z);o.scale.set(w,h,d);col.setScalar(.23+.53*plan())
  })
  kit.instances(kit.object,gableRoof(.23),tile,outskirts.length,(o,i,col)=>{
    const {x,z,h,w,d,turned,roof}=outskirts[i]
    o.position.set(x,h-.04,z);o.scale.set(turned?d:w,roof,turned?w:d)
    o.rotation.y=turned?Math.PI*.5:0
    col.setScalar(.29+.47*plan())
  })
  // Windows stay on exposed bays, even when the skyline is seen in
  // profile. Dark streets and lit clusters break the uniform roof grid.
  const distantLights=[]
  for(const block of outskirts){
    const glow=lanes(block.x*.03,block.z*.035)
    if(glow<.34)continue
    const north=plan()<.5
    const s=plan()>.5?1:-1,row=plan()>.54?.82:.49
    for(let i=-1;i<=1;i++)if(plan()<glow)
      distantLights.push([block,north,s,i,row,.28+plan()**2*2.52])
  }
  kit.instances(kit.object,cube,glass,distantLights.length,(o,i,col)=>{
    const [{x,z,h,w,d},north,s,k,row,gain]=distantLights[i]
    o.position.set(x+w*(north?.289*k:s*.501),row*h,z+d*(north?s*.501:.289*k))
    o.scale.set(north?w*.142:.04,h*.18,north?.04:d*.142)
    col.setRGB(gain,gain*.69,gain*.43)
  })
  batchRigid(kit,towers)
  const color=new Color()
  const windowsOfs=windows.instanceMatrix.array.slice()
  function update(seconds,wind,power){
    for(let i=0;i<houses.length;i++){
      const h=houses[i],j=h.index
      const heat=front.heat[j]*power,char=front.char[j]
      const damage=smooth(.03,.72,char)
      const bounce=spill[j]
      color.copy(h.color).multiplyScalar(1-.78*damage)
      color.r+=heat*1.56+bounce*2.91;color.g+=heat*.194+bounce*.531
      main.setColorAt(i,color)
      roofs.burn(h,char,heat,bounce)
      color.multiplyScalar(.348)
      eaves.setColorAt(i,color)
      const sag=smooth(.41,.78,char+.081*Math.sin(i*17.78))
      const shift=sag*.43*h.shaft
      for(let j=0;j<3;j++){
        const k=(i*3+j)*16,m=stacks.instanceMatrix.array
        m[k+4]=shift*stackRest[k+5]
        m[k+12]=stackRest[k+12]+shift*(stackRest[k+13]-h.h)
        m[k+13]=stackRest[k+13]-sag*h.r*.522
        const base=(j===2?.37:1.04)*h.tint*(1-.82*damage)
        color.setRGB(base+heat*5.1+bounce*2.7,base+heat*.86+bounce*.49,base)
        stacks.setColorAt(i*3+j,color)
      }
    }
    roofs.finish()
    for(const {i,c,index:k,right:x,down:z,u,v,occlusion:a,pool:l} of streetSamples){
      const glow=(1-v)*((1-u)*spill[k]+u*spill[k+x])+v*((1-u)*spill[k+z]+u*spill[k+x+z])
      c.setXYZ(i,a+2.6*l+glow*8.14,a+.966*l+glow*1.94,a+.26*l+.083*glow)
    }
    for(const c of streetColors)c.needsUpdate=true
    for(let i=0;i<lit.length;i++){
      const cell=houses[lit[i][0]].index
      // A room lights before its panes lose their warm reflection.
      const window=lit[i],source=front.heat[cell]*power,floor=window[2]
      const h=smooth(.077,.79-.132*floor,source)*(.80+.16*Math.cos(seconds*8+i*45))
      const damage=smooth(.06,.68,front.char[cell])
      const q=lit[i][4]*(1-damage)+.046*spill[cell]
      const glow=h*(1-.91*damage)*(.67+.34*Math.cos(.47*i+seconds*2.2))
      color.setRGB(q+glow*4.76,q*.76+glow*.91,q*.57+glow*.043)
      windows.instanceMatrix.array[i*16+5]=windowsOfs[i*16+5]*(1-.47*damage)
      windows.setColorAt(i,color)
    }
    stacks.instanceMatrix.needsUpdate=windows.instanceMatrix.needsUpdate=true
    for(const m of [main,stacks,eaves,windows])m.instanceColor.needsUpdate=true
  }
  return update
}

// Sample the rendered hillside, including the diagonal of each terrain
// triangle. A thin trunk placed on the continuous noise alone can float
// above a valley between terrain vertices.
function groundAt(terrain,x,z){
  const step=184/96
  const u=x/step+48,v=z/step+48
  const a=Math.floor(u),b=Math.floor(v),i=a+b*97
  const dx=u-a,dz=v-b
  if(dx+dz<1)return (1-dx-dz)*terrain.getY(i)+dx*terrain.getY(i+1)+dz*terrain.getY(i+97)
  return (dx+dz-1)*terrain.getY(i+98)+(1-dx)*terrain.getY(i+97)+(1-dz)*terrain.getY(i+1)
}

// Pick a free corridor through neighbouring trunks. Find the first
// terrain contact along the stem, including any intervening crest.
function windfall(tree,trees,rand,terrain){
  const [x,y,z,h,index]=tree
  let best=-1,dx,dz
  const bearing=(rand()-.5)*3.49
  for(let i=0;i<7;i++){
    const a=bearing+2.4*i,r=Math.cos(a),s=Math.sin(a)
    let space=.423
    for(const t of trees){
      if(t===tree)continue
      const u=t[0]-x,v=t[2]-z,d=r*u+s*v
      if(d>.031&&d<h)space=Math.min(space,Math.abs(s*u-r*v))
    }
    if(space>best){best=space;dx=r;dz=s}
    if(best>=.36)break
  }
  if(best<.12)return
  let slope=-1
  for(let i=1;i<=13;i++){
    const r=h*.918*i/13
    const width=h*(.014-.01*i/13)
    slope=Math.max(slope,(groundAt(terrain,x+r*dx,z+r*dz)+width-y)/r)
  }
  const angle=Math.PI/2-Math.atan(slope)
  const duration=.46+.384*Math.sqrt(h)
  const impact={x:x+h*.61*dx,z:z+h*.61*dz,index,delay:duration,strength:.31+.078*h}
  return {x,y,z,dx,dz,angle,duration,impact}
}

function forest(kit,trees,front,quality,height,sites,spill,terrain,impacts,rate) {
  const fallRand=random(kit.seed+18371)
  for(const t of trees)t[1]=groundAt(terrain,t[0],t[2])+.047
  const falls=trees.map(t=>{
    if(fallRand()>.311)return
    const f=windfall(t,trees,fallRand,terrain)
    if(f)impacts.push(f.impact)
    return f
  })
  const close=conifers(kit,trees,{rings:quality==='preview'?6:11})
  const rand=kit.rand,outer=[]
  for(let i=0;i<524;i++){
    const a=TAU*rand(),r=23+rand()**1.36*49,x=Math.cos(a)*r,z=Math.sin(a)*r
    outer.push([x,height(x,z)-.39,z,3+rand()*8])
  }
  conifers(kit,outer,{rings:quality==='preview'?4:6})
  // The same branching pattern at one triangle per bough fills the
  // slopes beyond the active cells. Keep gaps in the canopy in clumps.
  const far=quality==='preview'?1970:3740
  const gap=periodic(64,kit.seed+75),loc=random(kit.seed+623)
  const fringe=kit.surface(0xb2c5bd,.94,0,{vertexColors:true,side:DoubleSide})
  kit.instances(kit.object,spruce(375,-1),fringe,far,(o,i,col)=>{
    const a=TAU*(i+loc()*.84)/far,r=36+loc()**1.19*85
    const x=r*Math.cos(a),z=r*Math.sin(a)
    const group=gap(x*.055,z*.044),size=3.91+loc()*5+group*3
    const h=size*(.35+.73*smooth(.12,.49,group))
    o.position.set(x,height(x,z)-.56,z)
    o.scale.set(h*(.97+loc()*.36),h,h*(.96+loc()*.53))
    o.rotation.y=loc()*TAU
    col.setScalar(.28+.56*loc())
  })
  const color=new Color()
  const matrices=close.leaves.instanceMatrix.array.slice()
  const crown=random(kit.seed+3881)
  const inlets=trees.map(t=>{
    const [x,y,z,h,index]=t
    if(crown()<.402)return
    const lift=h*(.304+.269*crown())
    const site={index,lift,position:[x,y+lift,z],tilt:[(crown()-.5)*.136,.0],w:h*.36,d:h*.31,h:h*(.66+.448*crown())}
    sites.push(site)
    return site
  })
  // The sparse wooden skeleton survives the canopy. Bake the twigs once
  // into a single instanced mesh, so exposure requires no per-frame mesh work.
  const twigs=[],twigRand=random(1591)
  for(let i=0;i<13;i++){
    const a=2.4*i,r=.15*(1-i*.053)*(.73+twigRand()*.27)
    const w=.0075*(1-i*.056),y=.18+i*.052,k=(twigRand()-.62)*.092
    const x=r*Math.cos(a),z=r*Math.sin(a)
    for(const side of [-1,1])twigs.push(0,y-w,0,0,y+w,0,x,y+k,z,0,y+w,0,x,y+k,z,x*.55,y+side*w+k*.32,z*.55)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(twigs,3));geo.computeVertexNormals()
  const branches=kit.surface(0x231815,.93,0,{side:DoubleSide})
  const bones=kit.instances(kit.object,geo,branches,trees.length,(o,i,col)=>{
    const [x,y,z,h]=trees[i];o.position.set(x,y,z);o.scale.setScalar(h);o.rotation.y=i*3.86
  })
  const branchesRest=bones.instanceMatrix.array.slice(),stemsRest=close.stems.instanceMatrix.array.slice()
  const lean=Float32Array.from(trees,()=>.087*(fallRand()-.5))
  function update(time,wind,power) {
    for(let i=0;i<trees.length;i++) {
      const t=trees[i],j=t[4],h=front.heat[j]*power
      const ash=smooth(.03,.78,front.char[j])
      const char=t[5]*(1-ash*.94)
      const sky=spill[j]
      color.setRGB(char+h*4.77+sky*8.46,char+h*.412+sky*1.27,char+.059*sky)
      close.leaves.setColorAt(i,color)
      color.setRGB(.37+.64*(1-ash)+h*4.48+sky*6.44,.14+.72*(1-ash)+sky*1.49,.12+.7*(1-ash))
      close.stems.setColorAt(i,color)
      const u=t[0]*.437+t[2]*.263-time*1.48
      const gust=Math.sin(u)+.42*Math.cos(t[2]*1.167-time*2.71)
      const sway=t[3]*(lean[i]+wind*(.0044+.0029*gust)*(1-.87*ash))
      const size=1-.91*ash,fall=falls[i],inlet=inlets[i]
      if(fall){
        // The fall continues even if the fire is doused. Time comes from
        // the fixed-step damage record, so a direct seek finds the same pose.
        const stamp=front.charredAt[j]
        const age=stamp<0?0:Math.max(0,time-stamp/rate)
        const q=clamp(age/fall.duration)
        const since=Math.max(0,age-fall.duration)
        const bounce=.047*Math.abs(Math.sin(17.39*since))*Math.exp(-since*8.9)
        const angle=fall.angle*(q*(.112+.888*q*q))-bounce
        const sn=Math.sin(angle),cs=Math.cos(angle),drift=sway*(1-q)
        topple(close.stems.instanceMatrix,i,stemsRest,fall,cs,sn,1,.93*drift)
        topple(close.leaves.instanceMatrix,i,matrices,fall,cs,sn,size,drift)
        topple(bones.instanceMatrix,i,branchesRest,fall,cs,sn,1,drift)
        if(inlet){
          const m=close.leaves.instanceMatrix.array,k=16*i+4
          for(let a=0;a<3;a++)inlet.position[a]=t[a]+m[k+a]*inlet.lift/t[3]
          inlet.crown=1-.823*smooth(.42,1,q)
        }
        continue
      }
      if(inlet)inlet.position[0]=t[0]+sway*inlet.lift/t[3]
      close.leaves.instanceMatrix.array[16*i+4]=bones.instanceMatrix.array[16*i+4]=sway
      close.stems.instanceMatrix.array[16*i+4]=.93*sway
      close.stems.instanceMatrix.array[16*i+12]=t[0]+sway*.455
      for(const k of [0,1,2,8,9,10])close.leaves.instanceMatrix.array[16*i+k]=matrices[16*i+k]*size
    }
    close.leaves.instanceMatrix.needsUpdate=close.stems.instanceMatrix.needsUpdate=bones.instanceMatrix.needsUpdate=true
    close.leaves.instanceColor.needsUpdate=close.stems.instanceColor.needsUpdate=true
  }
  return update
}

// A street fire first shows in an upstairs opening. A running ground
// fire climbs individual trees. Keep these attachments in the same frame
// as their parent geometry, with one shared draw across the district.
async function attachments(kit,renderer,quality,seed,front,city,sites,sceneDepth){
  const flame=kit.own(await createFire({renderer,preset:city?'city':'forest',quality,seed,
    sceneDepth,particles:false,light:false,ports:[],capacity:Math.max(1,sites.length)}))
  kit.object.add(flame.object)
  const lit=[]
  const rnd=random(seed+143)
  for(const s of sites){
    s.level=.44+.36*rnd()
    s.port={position:s.position,tilt:s.tilt,width:s.w,depth:s.d,height:s.h,phase:51*rnd(),gain:0}
  }
  function update(seconds){
    lit.length=0
    for(const s of sites){
      const heat=front.heat[s.index],damage=front.char[s.index]
      if(heat<.113||front.fuel[s.index]<.004)continue
      const p=s.port
      const reach=smooth(.064,s.level,heat)*(1-smooth(.34,.81,damage))*(s.crown??1)
      const pulse=.859+.093*Math.sin(seconds*4.29+p.phase)+.137*Math.cos(seconds*2.89+p.phase*2.97)
      p.height=s.h*(.557+.442*reach)*pulse
      p.gain=reach*(city?.93:.79)*pulse
      if(p.gain>.013)lit.push(p)
    }
    flame.setPorts(lit)
    flame.update(seconds)
  }
  return {update,set:flame.set}
}

export async function district(kit,renderer,scene,quality,seed,city,sceneDepth){
  const n=city?15:17, size=city?3.6:2.41, rand=kit.rand
  const fuel=new Float32Array(n*n)
  const elevations=new Float32Array(n*n)
  const heights=new Float32Array(n*n)
  const noise=periodic(128,seed+941)
  const trees=[],houses=[]
  const height=(x,z)=>city?0:(noise(x*.084,z*.069)-.5)*2.1-.09*z+smooth(12,46,Math.hypot(x,z))*(noise(x*.053,z*.034)*9.4)
  for(let r=0;r<n;r++)for(let c=0;c<n;c++){
    const i=r*n+c
    const x=(c+.5-n/2)*size,z=(r+.5-n/2)*size,y=height(x,z)
    if(city) {
      const open=Math.abs(x)===3*size||z===0
      fuel[i]=open?0:.68+.31*rand()
      const h=3.41+rand()*3.92+(rand()>.91?2.16:0), roof=.77+rand()*.86
      elevations[i]=open?0:h-.057*roof
      heights[i]=open?.67:4.7+rand()**1.74*6.86
      if(!open) houses.push({x,z,h,w:2.77+rand()*.58,d:2.62+rand()*.56,r:roof,index:i,
        color:new Color().setHSL(.036+rand()*.066,.1+rand()*.32,.55+rand()*.37),
        tile:new Color().setHSL(rand()>.36?.051:.609,.12+rand()*.36,.33+rand()*.48),tint:.52+rand()*.51})
    }else{
      const path=Math.abs(x-6.02-2.8*Math.sin(.17*z))<1.38
      fuel[i]=path?0:.61+rand()*.38
      const h=3.43+rand()*4.23
      elevations[i]=y-.21
      heights[i]=.91*h+2.67
      if(path) continue
      if(rand()<.89)trees.push([x+(rand()-.5)*size*.9,y-.24,z+(rand()-.5)*size*.91,h,i,.41+rand()*.51])
      if(rand()<.42)trees.push([x+.77,y-.19,z-.48,h*.67,i,.47+rand()*.43])
    }
  }
  const rate=city?.294:.426,impacts=[]
  const damage=random(seed+7443)
  const charThreshold=Float32Array.from(fuel,()=>city?.249+.209*damage():.338+.19*damage())
  for(const h of houses){
    h.fracture=charThreshold[h.index]
    if(damage()<.337)impacts.push({x:h.x,z:h.z,index:h.index,delay:.39,strength:.31+.061*h.h})
  }
  const front=createFireFront({columns:n,rows:n,cellSize:size,seed,fuel,elevation:height,charThreshold,
    radiation:city?.29:.38,emberCapacity:24,emberRate:city?.39:.51,emberRange:3,emberLifetime:.84,
    fuelRate:(x,z)=>.77+.39*noise(.317*x,.35*z),
    moisture:(x,z)=>city?.035:.061+.18*noise(.073*x,.083*z)})
  const geo=new PlaneGeometry(184,184,96,96)
  geo.rotateX(-Math.PI/2)
  const p=geo.attributes.position
  const extend=x=>x+Math.sign(x)*Math.max(0,Math.abs(x)-46)**2*.038
  for(let i=0;i<p.count;i++){
    const x=extend(p.getX(i)),z=extend(p.getZ(i))
    const y=height(x,z)-.086
    p.setXYZ(i,x,y,z)
    geo.attributes.uv.setXY(i,.5+x/184,.5-z/184)
  }
  geo.computeVertexNormals()
  const soil=groundMaterial(kit,28,city)
  soil.color.setHex(city?0x8e8387:0x99805d)
  const floor=kit.mesh(kit.object,geo,soil)
  const sites=[],spill=new Float32Array(n*n)
  const tick=city?town(kit,houses,front,sites,spill):forest(kit,trees,front,quality,height,sites,spill,p,impacts,rate)
  const detail=await attachments(kit,renderer,quality,seed,front,city,sites,sceneDepth)
  const broad=new Float32Array(n*n)
  function bounce(t){
    // Wide, slowly changing light on nearby roofs and unburnt trees.
    // The local lights still supply direction and the specular response.
    const H=front.heat
    // A second, broad pool catches the silhouettes just ahead of
    // the front. Weight the centre more heavily than distant fuel.
    for(let i=0;i<H.length;i++){
      const col=i%n
      broad[i]=H[i]*.32+
        ((col>0?H[i-1]:0)+(col<n-1?H[i+1]:0))*.226+
        ((col>1?H[i-2]:0)+(col<n-2?H[i+2]:0))*.114
    }
    for(let i=0;i<H.length;i++){
      const x=i%n,z=Math.floor(i/n)
      const a=x===0?0:H[i-1],b=x===n-1?0:H[i+1],c=z===0?0:H[i-n],d=z===n-1?0:H[i+n]
      const wave=.89+.11*Math.cos(1.47*x-3.63*t+z*.237)
      const halo=broad[i]*.32+
        ((z>0?broad[i-n]:0)+(z<n-1?broad[i+n]:0))*.226+
        ((z>1?broad[i-2*n]:0)+(z<n-2?broad[i+2*n]:0))*.114
      spill[i]=(.109*(a+b+c+d)+.211*Math.max(a,b,c,d)+.232*halo)*wave*clamp(intensity)
    }
  }
  const soilSamples=[],sampleColor=new Float32BufferAttribute(new Float32Array(p.count*3).fill(1),3)
  soil.vertexColors=true
  geo.setAttribute('color',sampleColor)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)/size+(n-1)/2,z=p.getZ(i)/size+(n-1)/2
    if(x<-.5||z<-.5||x>=n-.5||z>=n-.5)continue
    const col=Math.min(n-2,Math.max(0,Math.floor(x))),row=Math.min(n-2,Math.max(0,Math.floor(z)))
    soilSamples.push({i,index:row*n+col,u:clamp(x-col),v:clamp(z-row)})
  }
  const sample=(field,k,u,v)=>(1-v)*((1-u)*field[k]+u*field[k+1])+v*((1-u)*field[k+n]+u*field[k+n+1])
  function markSoil(){
    for(const {i,index,u,v} of soilSamples){
      const h=sample(front.heat,index,u,v)*intensity
      const a=1-.87*smooth(.07,.67,sample(front.char,index,u,v))
      sampleColor.setXYZ(i,a+h*9.1,a+h*1.14,a+h*.1)
    }
    sampleColor.needsUpdate=true
  }
  scene.fog=new FogExp2(city?0x202338:0x302833,city?.0106:.0119)
  await distant(kit,renderer,{name:city?'night':'smoke',level:-3,lake:false,range:422,air:scene.fog.color})
  const effect=await createFireArea({renderer,preset:city?'city':'forest',quality,seed,front,
    sceneDepth,elevation:elevations,flameHeight:heights,maxPorts:quality==='preview'?88:289,rate,wind:[2,.23]})
  function start(){
    if(city) {
      effect.ignite(-3.6,3.6,4.91)
      effect.ignite(3.6,-7.2,2.51)
    } else effect.ignite(-5,-1.7,3.82)
  }
  start()
  const update=effect.update,reset=effect.reset,set=effect.set
  let wind=2,intensity=1
  effect.set=patch=>{
    set(patch)
    wind=patch.wind?.[0]??wind
    intensity=patch.intensity??intensity
    detail.set({...patch,smoke:0})
  }
  effect.reset=()=>{reset();start();return effect.update(0)}
  effect.update=t=>{
    if(t<effect.state.time)effect.reset()
    const before=effect.state.time
    const result=update(t)
    result.failure=null
    if(t>before&&t-before<=.45)for(const e of impacts){
      const stamp=front.charredAt[e.index]
      if(stamp<0)continue
      const contact=stamp/rate+e.delay
      if(contact>before&&contact<=t&&e.strength>(result.failure?.strength??0))result.failure=e
    }
    bounce(t)
    tick(t,wind,intensity)
    detail.update(t)
    markSoil()
    return result
  }
  effect.start=start
  effect.surface=floor
  return effect
}
