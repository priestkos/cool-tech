import {
  BufferAttribute, BufferGeometry, DataTexture, DoubleSide, DynamicDrawUsage, LinearFilter, LinearMipmapLinearFilter, Mesh,
  MeshBasicMaterial, RepeatWrapping, Scene
} from 'three'
import { bankDistance } from '../../src/shedding.js'
import { sampleCurrent } from '../../src/current.js'
import { area, dapple } from './site.js'
import { noise, random, smooth } from '../seed.js'

// Lace of bubbles in three independent rows. Alpha holds the cover. The
// fourth row is a plain soft band for the shade behind a root, the fifth one
// is combed into long strands: light lying along the current.
function lace(){
  const w=1024,h=320,data=new Uint8Array(4*w*h)
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
    const row=y>>6,v=((y&63)+.5)/32-1,u=x/w,s=41*row
    // Every frequency is a whole number per width, so the row tiles.
    const a=noise(u*16+s,v*1.1+s,15),b=noise(u*64,v*5+s,63),c=noise(u*128,v*11+s,127),d=noise(u*256,v*21+s,255)
    const body=1-Math.abs(v+.9*(a-.5))*1.45,thread=1-Math.abs(b+.4*(c-.5)-.5)*5
    const cover=smooth(.22,.8,body*.75+.62*(a-.5)+.5*(b-.5)+.3*(c-.5)+.18*thread)*(.45+.55*smooth(.3,.6,d+.35*(c-.5)))
    data[k]=data[k+1]=data[k+2]=205+50*d
    data[k+3]=255*cover*smooth(0,.16,1-Math.abs(v))
    if(row===4){
      const strand=.6*noise(u*4+s,v*3.5+s,3)+.4*noise(u*16+s,v*11+s,15)
      data[k]=data[k+1]=data[k+2]=255;data[k+3]=255*(1-v*v)**1.5*smooth(.4,.64,strand)
    }
    if(row===3){data[k]=data[k+1]=data[k+2]=255;data[k+3]=255*(1-v*v)**2}
  }
  const map=new DataTexture(data,w,h)
  map.wrapS=RepeatWrapping
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

// Foam which the roots catch or let go. A line hangs between two neighbours
// and sags with the current; a streak leaves a shoulder, winds up in the shed
// eddies and dissolves. A few long threads ride the tide between the trees and
// show where it goes. Before some roots a pale crescent swells with the head,
// behind them lies a soft shade. The strips lie on the displaced surface and
// are blended over the finished water, behind the depth of the wood alone.
const period=20,births=100,ages=18,life=4.3
export function createFoam({level,water,site,seed,wood}){
  const rand=random(seed^0x77c1),distance=bankDistance(site.bank),v={},strips=[]
  const inner=site.sections.filter(s=>s.radius>.02&&s.x>-.9)
  const taken=new Map()
  // The eddies repeat after 20 s. Follow a parcel from every fifth of a
  // second once; a streak then joins the parcels of different age.
  function trace(x0,z0){
    const path=new Float32Array(3*births*ages),sub=3,dt=life/(ages-1)/sub
    for(let n=0,k=0;n<births;n++){
      let x=x0,z=z0,t=n*period/births,free=1
      for(let a=0;a<ages;a++,k+=3){
        path[k]=x;path[k+1]=z;path[k+2]=free
        for(let i=0;i<sub&&free;i++,t+=dt){
          water.sample(x,z,v,t)
          water.sample(x+.5*dt*v.x,z+.5*dt*v.z,v,t+.5*dt)
          const nx=x+dt*v.x,nz=z+dt*v.z
          if(distance(nx,nz)<.008)free=0
          else{x=nx;z=nz}
        }
      }
    }
    return path
  }
  function follow(s,t){
    for(let a=0;a<ages;a++){
      const f=(((t-a*life/(ages-1))/period%1+1)%1)*births,i=Math.floor(f)%births,u=f-Math.floor(f)
      const j=3*(i*ages+a),k=3*((i+1)%births*ages+a),p=s.paths,q=s.line[a]
      q[0]=p[j]+(p[k]-p[j])*u;q[1]=p[j+1]+(p[k+1]-p[j+1])*u;q[2]=p[j+2]+(p[k+2]-p[j+2])*u
    }
  }
  function travel(s,t){
    const end=s.path.length*step-s.reach,at=((t+s.start)%end+end)%end
    s.shown??=[]
    for(let k=0;k<s.line.length;k++){
      const f=(at+s.reach*k/(s.line.length-1))/step,i=Math.min(s.path.length-2,Math.floor(f)),u=Math.min(1,f-i),a=s.path[i],b=s.path[i+1]
      s.line[k][0]=a[0]+(b[0]-a[0])*u;s.line[k][1]=a[1]+(b[1]-a[1])*u
      s.shown[k]=s.sun[i]+(s.sun[i+1]-s.sun[i])*u
    }
    return smooth(0,2,at)*(1-smooth(end-2,end,at))
  }
  for(let i=0;i<inner.length;i++)for(let j=i+1;j<inner.length;j++){
    const a=inner[i],b=inner[j],dx=b.x-a.x,dz=b.z-a.z,gap=Math.hypot(dx,dz)
    if(gap<.13||gap>.46||(taken.get(a)??0)+(taken.get(b)??0)>0||rand()<.45)continue
    sampleCurrent(site.field,(a.x+b.x)/2,(a.z+b.z)/2,v)
    const speed=Math.hypot(v.x,v.z)||1
    // Only a gap across the current holds a line.
    if(Math.abs(dx*v.x+dz*v.z)/(gap*speed)>.62)continue
    const n=7,line=[],sag=gap*(.1+.22*rand())
    for(let k=0;k<n;k++){
      const f=k/(n-1),s=4*f*(1-f)*sag
      line.push([a.x+dx*f+v.x/speed*s,a.z+dz*f+v.z/speed*s])
    }
    taken.set(a,1+(taken.get(a)??0));taken.set(b,1+(taken.get(b)??0))
    strips.push({kind:'held',line,width:.009+.01*rand(),drift:0,alpha:.42+.25*rand(),length:gap})
  }
  for(const s of inner){
    if(rand()<.68)continue
    sampleCurrent(site.field,s.x-.12,s.z-.05,v)
    const speed=Math.hypot(v.x,v.z)
    if(speed<.06)continue
    const side=rand()<.5?-1:1,r=s.radius+.022
    const x=s.x-v.z/speed*r*side+v.x/speed*.01,z=s.z+v.x/speed*r*side+v.z/speed*.01
    if(distance(x,z)<.012)continue
    strips.push({kind:'streak',line:Array.from({length:ages},()=>[x,z]),paths:trace(x,z),width:.011+.013*rand(),drift:speed,alpha:.38+.27*rand(),length:speed*life})
  }
  for(const s of inner){
    if(s.radius<.026)continue
    sampleCurrent(site.field,s.x-.16,s.z-.06,v)
    const speed=Math.hypot(v.x,v.z),pale=rand()<.4
    if(speed<.06)continue
    const ux=v.x/speed,uz=v.z/speed,arc=(a,r)=>[s.x-ux*Math.cos(a)*r-uz*Math.sin(a)*r,s.z-uz*Math.cos(a)*r+ux*Math.sin(a)*r]
    if(pale)strips.push({kind:'crescent',line:Array.from({length:9},(_,k)=>{
      const a=(k/8-.5)*2.5
      return arc(a,s.radius+.026+.02*a*a)
    }),width:.011+.005*rand(),drift:0,alpha:.8,length:.22,x:s.x,z:s.z})
    // The shoulder itself catches the sky: a soft band, no foam.
    strips.push({kind:'shoulder',line:Array.from({length:9},(_,k)=>arc((k/8-.5)*2.7,1.25*s.radius+.03)),
      width:.016+.45*s.radius,drift:0,alpha:.34,length:0,x:s.x,z:s.z})
    const line=Array.from({length:6},(_,k)=>arc(Math.PI,s.radius*.5+k*(.034+.6*s.radius)))
    // Some roots leave a trace four or five diameters long: light on both
    // sides of the dead water, closing and then swinging with the eddies.
    if(s.radius>.026&&s.radius<.065&&rand()<.6){
      const long=s.radius*(8+2.5*rand()),beat=2*Math.PI*rand()
      for(const hand of [-1,1])strips.push({kind:'wake',beat2:beat,x:s.x,z:s.z,line:Array.from({length:8},(_,k)=>{
        const f=k/7,along=-.5*s.radius+f*long,off=hand*s.radius*(1.25-.75*smooth(.1,.65,f))
        return [s.x+ux*along-uz*off,s.z+uz*along+ux*off]
      }),width:.012+.28*s.radius,drift:speed,alpha:hand>0?.6:.4,length:1.4*long})
    }
    strips.push({kind:'shade',line,width:s.radius*1.5,drift:0,alpha:.6,length:0,x:s.x,z:s.z})
  }
  // The tide in a few long threads. Each follows a path traced once through
  // the steady current, and enters and leaves as nothing.
  const stations=16,step=.1
  for(let n=0;n<12;n++){
    let x=area.minX+.1,z=area.minZ+.15+(area.maxZ-area.minZ-2)*(n+.25+.5*rand())/12
    const path=[[x,z]]
    while(path.length<700){
      sampleCurrent(site.field,x,z,v)
      const d=distance(x,z),e=.02,near=Math.max(0,1-d/.1)
      let nx=distance(x+e,z)-distance(x-e,z),nz=distance(x,z+e)-distance(x,z-e)
      const l=Math.hypot(nx,nz)||1
      nx/=l;nz/=l
      const into=Math.min(0,v.x*nx+v.z*nz)
      x+=(v.x-nx*into*near+nx*.05*near)*step
      z+=(v.z-nz*into*near+nz*.05*near)*step
      if(x>area.maxX-.1||z>area.maxZ-.1||z<area.minZ+.1)break
      path.push([x,z])
    }
    const reach=4+2.4*rand() // seconds of travel between tail and tip
    if(path.length*step<reach*2)continue
    strips.push({kind:'thread',path,reach,line:Array.from({length:stations},()=>[0,0]),width:.016+.016*rand(),drift:0,
      alpha:.32+.18*rand(),length:1.2,start:rand()*path.length*step})
  }
  // Broad cool light in the same streamlines. It parts at the roots, narrows
  // before them and leaves most of the water alone.
  for(const s of strips.filter(s=>s.kind==='thread')
    .flatMap((s,i)=>i%2?[s]:[s,s]))
    strips.push({...s,kind:'sheen',reach:3.4+1.6*rand(),line:Array.from({length:12},()=>[0,0]),width:.09+.08*rand(),
      alpha:.27+.14*rand(),length:1.3,start:rand()*s.path.length*step})
  const count=strips.reduce((n,s)=>n+2*s.line.length,0),index=[]
  const position=new BufferAttribute(new Float32Array(3*count),3),colour=new BufferAttribute(new Float32Array(4*count),4),uv=new BufferAttribute(new Float32Array(2*count),2)
  for(const a of [position,colour,uv])a.setUsage(DynamicDrawUsage)
  let first=0
  for(const s of strips){
    Object.assign(s,{first,row:s.kind==='sheen'||s.kind==='wake'?4:s.kind==='shade'||s.kind==='shoulder'?3:Math.floor(3*rand()),phase:rand(),beat:2*Math.PI*rand()})
    for(let k=0;k<s.line.length-1;k++){const a=first+2*k;index.push(a,a+1,a+2,a+2,a+1,a+3)}
    first+=2*s.line.length
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',position);geometry.setAttribute('color',colour);geometry.setAttribute('uv',uv)
  geometry.setIndex(index)
  const map=lace()
  const material=new MeshBasicMaterial({map,vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide})
  const mask=new MeshBasicMaterial({colorWrite:false}),scene=new Scene()
  const blocker=new Mesh(wood.geometry,mask),film=new Mesh(geometry,material)
  blocker.renderOrder=-1
  film.frustumCulled=false
  scene.add(blocker,film)
  const P=position.array,C=colour.array,T=uv.array
  // Both edges of one station. Foam is warm like the mud it carries, the
  // reflected sky is not.
  function rail(i,x,z,nx,nz,width,u,row){
    const p=3*i,q=2*i
    P[p]=x-nx*width;P[p+2]=z-nz*width;P[p+3]=x+nx*width;P[p+5]=z+nz*width
    T[q]=T[q+2]=u;T[q+1]=(row+.02)/5;T[q+3]=(row+.98)/5
  }
  const lay=(i,y,alpha)=>{P[3*i+1]=P[3*i+4]=y;C[4*i+3]=C[4*i+7]=alpha}
  function paint(i,r,g,b){const c=4*i;C[c]=C[c+4]=r;C[c+1]=C[c+5]=g;C[c+2]=C[c+6]=b}
  const side={x:0,z:0}
  function normalAt(line,k){
    const a=line[Math.max(0,k-1)],b=line[Math.min(line.length-1,k+1)],x=b[0]-a[0],z=b[1]-a[1],l=Math.hypot(x,z)||1
    side.x=-z/l;side.z=x/l
  }
  const bell=f=>Math.sin(Math.PI*f),looks={
    held:{width:f=>.75+.5*bell(f),show:f=>smooth(0,.1,f)*(1-smooth(.9,1,f))},
    crescent:{width:f=>.35+.65*bell(f),show:f=>smooth(0,.35,f)*(1-smooth(.65,1,f))},
    shoulder:{width:f=>.25+.75*bell(f),show:f=>smooth(0,.45,f)*(1-smooth(.55,1,f)),tint:[.15,.225,.19]},
    shade:{width:f=>.8+.5*f,show:f=>smooth(0,.2,f)*(1-smooth(.35,1,f)),tint:[.012,.022,.016]},
    streak:{width:f=>.7+1.5*f,show:f=>smooth(0,.12,f)*(1-smooth(.35,1,f))},
    wake:{width:f=>.7+.9*f,show:f=>smooth(.08,.36,f)*(1-smooth(.5,1,f)),tint:[.21,.30,.29]},
    sheen:{width:f=>.3+.7*bell(f),show:f=>smooth(0,.4,f)*(1-smooth(.6,1,f)),tint:[.2,.29,.3]},
    thread:{width:f=>.45+.55*bell(f),show:f=>smooth(0,.3,f)*(1-smooth(.7,1,f))}
  }
  // Most strips never leave their root: only height and cover change.
  for(const s of strips){
    const last=s.line.length-1,look=looks[s.kind]
    s.wide=s.line.map((_,k)=>s.width*look.width(k/last))
    s.cover=s.line.map((_,k)=>s.alpha*look.show(k/last)*(s.kind==='thread'?.6+.4*Math.sin(8*k/last+s.beat):1))
    for(let k=0;k<=last;k++){
      const i=s.first+2*k,[x,z]=s.line[k]
      if(!s.path||look.tint){
        const c=.17+.5*dapple(x,z)
        paint(i,...look.tint??[c,c*.93,c*.76])
      }
      normalAt(s.line,k)
      rail(i,x,z,side.x,side.z,s.wide[k],s.phase+k/last*s.length/1.15,s.row)
    }
    if(s.kind==='wake')s.side=s.line.map((_,k)=>{normalAt(s.line,k);return [side.x,side.z]})
    else if(s.x!==undefined)s.lift=s.line.map(([x,z])=>level.lift(x,z))
    if(s.path)s.sun=s.path.map(([x,z])=>.17+.5*dapple(x,z))
  }
  function update(t,camera){
    // Light on water belongs to a low gaze. From above one looks through it.
    const low=1-smooth(.3,.85,Math.abs(camera.matrixWorld.elements[9]))*.75
    const eye=camera.matrixWorld.elements,away=(x,z)=>Math.hypot(x-eye[12],eye[13],z-eye[14])
    for(const s of strips){
      const last=s.line.length-1
      if(s.lift){
        // Pressure rises and relaxes; the crescent shows only near its peak.
        const swell=level.breath(s.x,s.z,t),y=level.at(s.x,s.z)+.001
        const gain=s.kind==='crescent'?smooth(.75,1.5,swell):s.kind==='shade'?.5+.5*swell:swell
        for(let k=0;k<=last;k++)lay(s.first+2*k,y+s.lift[k]*swell,s.cover[k]*gain)
        continue
      }
      if(s.kind==='held'){
        for(let k=0;k<=last;k++)lay(s.first+2*k,level.at(s.line[k][0],s.line[k][1])+.001,s.cover[k])
        continue
      }
      if(s.side){
        // Short enough for a straight chord between two heights.
        const gain=low*(.7+.3*level.breath(s.x,s.z,t))*(.8+.9*smooth(1.2,3,away(s.x,s.z)))
        const [a,b]=[s.line[0],s.line[last]],y0=level.at(a[0],a[1])+.001,y1=level.at(b[0],b[1])+.001
        for(let k=0;k<=last;k++){
          const f=k/last,[x,z]=s.line[k],[nx,nz]=s.side[k],sway=.02*smooth(.25,1,f)*Math.sin(2.6*t-7*f+s.beat2),i=s.first+2*k
          rail(i,x+nx*sway,z+nz*sway,nx,nz,s.wide[k],s.phase+(f*s.length-s.drift*t)/1.15,s.row)
          lay(i,y0+(y1-y0)*f,s.cover[k]*gain)
        }
        continue
      }
      const ride=s.path?travel(s,t)*(s.kind==='sheen'?low:1):1
      if(ride===0){for(let k=0;k<=last;k++)lay(s.first+2*k,0,0);continue}
      if(s.paths)follow(s,t)
      for(let k=0;k<=last;k++){
        const [x,z,free]=s.line[k],f=k/last,i=s.first+2*k,left=t-life*f
        normalAt(s.line,k)
        // A streak wavers as the root shook it at its release: the shape
        // belongs to the parcel and travels with it. So do the bubbles.
        const sway=s.path?.045*Math.sin(5.1*f+s.beat)+.02*Math.sin(11*f+2*s.beat+.2*t):
          .062*f*(Math.sin(2.1*left+s.beat)+.6*Math.sin(3.7*left+2.3*s.beat)+.35*Math.sin(6.1*left))
        const px=x+side.x*sway,pz=z+side.z*sway
        rail(i,px,pz,side.x,side.z,s.wide[k],s.phase+(f*s.length-s.drift*t)/1.15,s.row)
        // Right before the lens a soft band is only a smear.
        const clear=s.kind==='sheen'?smooth(.55,1.3,away(px,pz)):1
        lay(i,level.at(px,pz)+.001,clear*s.cover[k]*(s.path?ride:free*(.62+.38*Math.sin(.55*left+s.beat))))
        if(s.kind==='thread'){const c=s.shown[k];paint(i,c,c*.93,c*.76)}
      }
    }
    for(const a of [position,colour,uv])a.needsUpdate=true
  }
  return {update,count:strips.length,
    render(r,camera){
      const clear=r.autoClear
      r.autoClear=false
      r.clearDepth()
      r.render(scene,camera)
      r.autoClear=clear
    },
    dispose(){geometry.dispose();material.dispose();mask.dispose();map.dispose()}}
}
