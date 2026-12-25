// Soft lit puffs for spray, ice dust and mist. Every puff is a closed formula
// of its age, so any moment can be drawn without the ones before it.
import {BufferAttribute,BufferGeometry,DataTexture,DynamicDrawUsage,LinearFilter,LinearMipmapLinearFilter,Mesh,MeshBasicMaterial,
  RGBAFormat,SRGBColorSpace,UnsignedByteType} from 'three'
import {noise,ramp} from './front.js'

function clouds(n=128){
  const data=new Uint8Array(n*n*16),w=2*n
  for(let k=0;k<4;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5)/n*2-1,y=(j+.5)/n*2-1,s=k*17.3
    const f=.5*noise(x*2.2+s,y*2.2,1.5)+.28*noise(x*5+s,y*5,4.5)+.15*noise(x*11+s,y*11,7.5)+.07*noise(x*23,y*23+s,9.5)
    const r=Math.hypot(x,y),a=ramp(.2,.8,1.1-r+1.9*(f-.5))*ramp(1,.72,r)
    const o=4*((j+(k>>1)*n)*w+i+(k&1)*n),lit=.74+.5*(f-.35)
    data[o]=data[o+1]=data[o+2]=Math.max(0,Math.min(255,255*lit));data[o+3]=255*a
  }
  const map=new DataTexture(data,w,w,RGBAFormat,UnsignedByteType)
  map.colorSpace=SRGBColorSpace;map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter;map.magFilter=LinearFilter;map.needsUpdate=true
  return map
}
/** puff: {at,life,x,y,z,vx,vy,vz,drag,fall,size,grow,alpha,turn,lit,cell}. */
export function createPlume({capacity=3000}={}){
  const geometry=new BufferGeometry(),position=new Float32Array(capacity*12),color=new Float32Array(capacity*16),uv=new Float32Array(capacity*8)
  const index=new Uint32Array(capacity*6)
  for(let i=0;i<capacity;i++)index.set([4*i,4*i+1,4*i+2,4*i,4*i+2,4*i+3],6*i)
  const attribute=(name,a,n)=>{const b=new BufferAttribute(a,n);b.setUsage(DynamicDrawUsage);geometry.setAttribute(name,b);return b}
  const buffers=[attribute('position',position,3),attribute('color',color,4),attribute('uv',uv,2)]
  geometry.setIndex(new BufferAttribute(index,1));geometry.setDrawRange(0,0)
  const material=new MeshBasicMaterial({map:clouds(),transparent:true,depthWrite:false,vertexColors:true})
  const mesh=new Mesh(geometry,material)
  mesh.frustumCulled=false;mesh.renderOrder=20;mesh.visible=false;mesh.name='Ice spray'
  const puffs=[],order=[]
  function update(t,camera,{sun=[.92,.78,.60],shade=[.27,.47,.69]}={}){
    order.length=0
    const e=camera.matrixWorld.elements
    for(const p of puffs){
      const s=t-p.at
      if(s<=0||s>=p.life)continue
      const k=p.drag,g=p.fall/k,f=(1-Math.exp(-k*s))/k
      p.X=p.x+p.vx*f;p.Z=p.z+p.vz*f;p.Y=p.y+(p.vy+g)*f-g*s
      if(p.Y<(p.floor??-1e9)-p.size)continue
      p.s=s;p.d=(p.X-e[12])*e[8]+(p.Y-e[13])*e[9]+(p.Z-e[14])*e[10]
      if(p.d<-.5)order.push(p)
    }
    order.sort((a,b)=>a.d-b.d)
    const n=Math.min(capacity,order.length),from=order.length-n
    for(let i=0;i<n;i++){
      const p=order[from+i],q=p.s/p.life,r=p.size*(1+p.grow*(1-Math.exp(-1.7*p.s)))
      // Fast water draws streaks along its way across the screen.
      let cos=Math.cos(p.turn),sin=Math.sin(p.turn),long=1
      if(p.long){
        const k=p.drag,g=p.fall/k,f=Math.exp(-k*p.s),vx=p.vx*f,vy=(p.vy+g)*f-g,vz=p.vz*f
        const a=vx*e[0]+vy*e[1]+vz*e[2],b=vx*e[4]+vy*e[5]+vz*e[6],l=Math.hypot(a,b)
        long=1+p.long*ramp(2,16,l);if(l>.01){cos=a/l;sin=b/l}
      }
      const lx=cos*r*long,ly=sin*r*long,wx=cos*r/Math.sqrt(long),wy=sin*r/Math.sqrt(long)
      let a=p.alpha*ramp(0,.07,q)*(1-ramp(p.late??.35,1,q))
      a*=ramp(1.5,9,-p.d)
      for(let j=0;j<4;j++){
        const x=j===1||j===2?1:-1,y=j>1?1:-1,u=x*lx-y*wy,v=x*ly+y*wx,o=12*i+3*j,m=16*i+4*j,w=8*i+2*j
        position[o]=p.X+e[0]*u+e[4]*v;position[o+1]=p.Y+e[1]*u+e[5]*v;position[o+2]=p.Z+e[2]*u+e[6]*v
        for(let l=0;l<3;l++)color[m+l]=shade[l]+sun[l]*p.lit
        color[m+3]=a
        uv[w]=((p.cell&1)+.5+.5*x)/2;uv[w+1]=((p.cell>>1)+.5+.5*y)/2
      }
    }
    geometry.setDrawRange(0,6*n);mesh.visible=n>0
    if(n)for(const b of buffers){b.clearUpdateRanges();b.addUpdateRange(0,4*n*b.itemSize);b.needsUpdate=true}
    return n
  }
  return {mesh,puffs,update,dispose(){mesh.removeFromParent();geometry.dispose();material.map.dispose();material.dispose()}}
}
