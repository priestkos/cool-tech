import {DataTexture,RepeatWrapping,LinearFilter,LinearMipmapLinearFilter} from 'three'
import {randomStream} from './fracture.js'

function tile(name,pixels,n,repeat=true){
  const t=new DataTexture(pixels,n,n)
  t.name='WateryJS · '+name
  if(repeat)t.wrapS=t.wrapT=RepeatWrapping
  t.generateMipmaps=true
  t.magFilter=LinearFilter
  t.minFilter=LinearMipmapLinearFilter
  t.needsUpdate=true
  return t
}

// Rasterize only the narrow neighbourhood of each cut. The tangents let
// the optics solve a ray/plane intersection without a deep parallax march.
function stroke(ax,az,bx,bz,radius,point) {
  const x0=Math.floor(Math.min(ax,bx)-radius), x1=Math.ceil(Math.max(ax,bx)+radius)
  const z0=Math.floor(Math.min(az,bz)-radius), z1=Math.ceil(Math.max(az,bz)+radius)
  const dx=bx-ax,dz=bz-az
  const inv=1/Math.max(.00001,Math.hypot(dx,dz)),nx=-dz*inv,nz=dx*inv
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const u=x+.5-ax,v=z+.5-az,k=Math.max(0,Math.min(1,(u*dx+v*dz)*inv*inv))
    const d2=(u-k*dx)**2+(v-k*dz)**2
    if(d2<radius*radius)point(x,z,Math.sqrt(d2),nx,nz,(u*nx+v*nz)<0?-1:1)
  }
}

export function icePlanes(seed=6138,n=1024) {
  const rand=randomStream(seed+305)
  const px=new Uint8Array(n*n*4),range=.043*n
  const near=new Float32Array(n*n).fill(range)
  for(let i=0;i<px.length;i+=4)px[i]=255
  function branch(x,z,theta,length,brightness,depth){
    const steps=Math.ceil(90*length),stride=length*n/steps
    let yaw=0
    const base=rand()*6.28
    for(let i=0;i<steps;i++){
      yaw=yaw*.88+.21*(rand()-.5)
      const dir=theta+yaw+.105*Math.sin(base+i*.25)+.12*(rand()-.5)
      const a=x+Math.cos(dir)*stride,b=z+Math.sin(dir)*stride
      const value=brightness*(.84+.16*Math.cos(i*.38+base))*(.6+.4*Math.min(1,(steps-i)/9))
      stroke(x,z,a,b,range,(u,v,d,nx,nz)=>{
        const id=(u&(n-1))+(v&(n-1))*n
        if(near[id]<d)return
        near[id]=d
        const k=id*4
        px[k]=Math.round(255*Math.sqrt(d/range))
        px[k+1]=Math.round(127.5+127.5*nx)
        px[k+2]=Math.round(127.5+127.5*nz)
        px[k+3]=Math.round(255*value)
      })
      x=a;z=b
      if(depth&&i>4&&rand()<.056)branch(x,z,dir+(rand()>.5?1:-1)*(.51+rand()*.83),Math.min(.36,length*(.15+.52*rand())),brightness*.51,depth-1)
    }
  }
  branch(.11*n,-.08*n,1.24,1.25,1,2)
  branch(.18*n,.22*n,.45,1.04,.87,2)
  branch(.86*n,.79*n,2.4,.63,.94,2)
  branch(.64*n,.41*n,-1.23,.56,.67,2)
  branch(.07*n,.87*n,-.65,.45,.47,1)
  return tile('internal fracture normals',px,n)
}

// Independent highlights and centres on the bubbles. Clusters are
// intermittent, with multiple trapped layers sampled at different depths.
export function inclusions(seed=6138,n=1024) {
  const rand=randomStream(seed+624)
  const px=new Uint8Array(n*n*4)
  const id=(x,z)=>4*((x&(n-1))+n*(z&(n-1)))
  for(let j=0;j<113;j++){
    const a=rand()*n,b=rand()*n,spread=2+rand()**2*.056*n
    const scale=.00085+rand()**4*.0071
    for(let i=0;i<5+rand()*67;i++){
      const cx=a+spread*(rand()+rand()-1),cz=b+spread*(rand()+rand()-1)
      const r=.39+n*scale*rand()**4
      for(let z=Math.floor(cz-r-1);z<cz+r+1;z++)for(let x=Math.floor(cx-r-1);x<cx+r+1;x++){
        const dx=x+.5-cx,dz=z+.5-cz,d=Math.hypot(dx,dz)
        if(d>r+.66)continue
        const alpha=Math.min(1,Math.max(0,r+.66-d),r*.84)
        const h=Math.min(1,d/r)
        const edge=h**5
        const spec=Math.max(0,1-Math.hypot(dx/r-.23,dz/r+.57)*2.65)**1.43
        const rim=.22+.78*Math.abs(.39*dx+.85*dz)/Math.max(.1,d)
        const k=id(x,z)
        px[k]=Math.max(px[k],Math.round(255*alpha*Math.min(1,spec+edge*rim+.095)))
        px[k+1]=Math.max(px[k+1],Math.round(255*alpha*(1-h*h)))
      }
    }
  }
  for(let i=0;i<158;i++){
    const theta=rand()*6.28,a=n*rand(),b=n*rand()
    const l=n*(.012+.38*rand()**5),bump=(rand()-.5)*.49
    const intensity=(.18+.8*rand())*Math.min(1,l/110)
    for(let j=0;j<1+3*rand();j++){
      let x=a+rand()*6,z=b+rand()*5
      const length=3+Math.floor(l/12*rand())
      for(let k=0;k<length;k++){
        const phi=theta+bump*k/length+.01*rand()
        const A=x+Math.cos(phi)*12,B=z+Math.sin(phi)*12
        stroke(x,z,A,B,1.05,(u,v,d)=>{
          const index=id(u,v)+2
          px[index]=Math.max(px[index],Math.round(intensity*245*Math.max(0,1-d)*Math.sin(Math.PI*(k+.5)/length)))
        })
        x=A;z=B
      }
    }
  }
  for(let i=3;i<px.length;i+=4)px[i]=Math.round(255*rand())
  return tile('air lenses and scuffs',px,n)
}

export function liveCuts(graph,seed=6138,n=1024){
  const rand=randomStream(seed+813)
  const px=new Uint8Array(n*n*4)
  function line(path,kind) {
    const radius=kind===2?.55:kind===1?.93:1.55
    const phase=rand()*6.28
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[a,b]=path[i]
      const w=radius*(.75+.25*Math.sin(i*.62+phase)+.35*rand())
      stroke((x+.59)*n,(z+.46)*n,(a+.59)*n,(b+.46)*n,w+3.1,(u,v,d,nx,nz,side)=>{
        if(u<0||u>=n||v<0||v>=n)return
        const k=4*(u+v*n)
        if(kind===0) {
          px[k+2]=Math.max(px[k+2],Math.round(255*Math.exp(-d*.7)))
          return
        }
        const ink=Math.min(1,Math.max(0,w+.55-d))*(kind===1?1:.73)
        const bevel=Math.max(0,1-Math.abs(d-w-.63)*.64)*(.52+.48*side*(.8*nx-.5*nz))
        px[k]=Math.max(px[k],Math.round(ink*255))
        px[k+1]=Math.max(px[k+1],Math.round(bevel*225))
        px[k+3]=Math.round(255*(kind===1?.07:.32))
      })
    }
  }
  for(const e of graph.edges.values())line(e.path,e.uses===1?0:1)
  for(const path of graph.cracks)if(![...graph.edges.values()].some(e=>e.path===path))line(path,2)
  return tile('advancing cracks',px,n,false)
}
