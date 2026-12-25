import { currentMap, sampleCurrent } from './current.js'
import { stoneHead } from './stone-head.js'

const clamp=(x,low=0,high=1)=>Math.min(high,Math.max(low,x))
function smooth(x) {
  const t=clamp(x)
  return t*t*(3-2*t)
}

// Surface drift on the bank grid. The depth-integrated discharge in
// bakeReach stays intact. A surface streamline may turn back on itself.
// Coordinates are world XZ in metres. Only the bake visits the contours.
// `head` scales the level around the stones (0 keeps it flat, 1 is v²/2g),
// `steep` limits its slope.
export function stoneCurrent({field,bank,obstacles=[],strength=1,shedding=false,head=1,depthAt=null,steep=Infinity}={}) {
  if(!field || !bank || !Number.isFinite(strength) || strength<0 || strength>2 ||
     typeof shedding!=='boolean'||!Number.isFinite(head)||head<0||head>2||!Array.isArray(obstacles))throw new RangeError('Expected a current map, bank and stone sections')
  const {minX,minZ,maxX,maxZ,width,height,data}=bank
  const dx=(maxX-minX)/(width-1),dz=(maxZ-minZ)/(height-1)
  if(!(data instanceof Uint8Array)||data.length!==width*height*4||!(dx>0&&dz>0)||
    !(field.data instanceof Uint8Array)||field.data.length!==4*field.width*field.height||
    !Number.isFinite(field.range)||field.range<=0)throw new RangeError('Invalid survey grids')
  const n=width*height
  const vx=new Float32Array(n),vz=new Float32Array(n),emit=new Float32Array(n)
  const tmp={},sources=[]
  const rest=head?stoneHead({field,bank,obstacles,strength:head,depthAt,steep}):null
  const ix=(field.width-1)/(field.maxX-field.minX),iz=(field.height-1)/(field.maxZ-field.minZ)
  for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k++){
    if(data[4*k]<=128)continue
    const x=minX+i*dx,z=minZ+j*dz
    sampleCurrent(field,x,z,tmp)
    vx[k]=tmp.x
    vz[k]=tmp.z
  }
  for(const stone of obstacles){
    const {s:z,y:x,radius,bounds,resistance=1}=stone
    if(![x,z,radius,resistance].every(Number.isFinite)||radius<=0||resistance<0||resistance>1)
      throw new RangeError('Expected a stoneSection or circular obstacle')
    if(!resistance || radius<2*Math.max(dx,dz))continue
    // Find the local downstream axis before the split. Average both
    // shoulders too, so one dry bank cannot steer a wake into a wall.
    let ax=0,az=0,weight=0
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      sampleCurrent(field,x+1.32*radius*Math.cos(a),z+1.32*radius*Math.sin(a),tmp)
      if(tmp.x*tmp.x+tmp.z*tmp.z<.0004)continue
      ax+=tmp.x;az+=tmp.z;weight++
    }
    const length=Math.hypot(ax,az)
    if(weight<2||length<.025*weight)continue
    ax/=length;az/=length
    const drive=clamp(length/weight,.035,1.3)*resistance
    let tail=radius,r=radius,sx=0
    if(bounds && stone.contours){
      let left=Infinity,right=-Infinity
      tail=-Infinity
      for(const ring of stone.contours)for(const [pz,px] of ring){
        const cross=(px-x)*az-(pz-z)*ax
        const along=(px-x)*ax+(pz-z)*az
        left=Math.min(left,cross);right=Math.max(right,cross)
        if(along>tail){tail=along;sx=cross}
      }
      r=(right-left)*.5
      sx=.32*sx+.68*(right+left)*.5
    }
    if(r<2*Math.max(dx,dz))continue
    if(shedding&&strength>0&&drive>.065){
      const offset=tail+.46*r
      sources.push({x:x+ax*offset+az*sx,z:z+az*offset-ax*sx,ax,az,r,drive,strength})
    }
    const span=radius+3.45*r, w=r*.46, L=r*.73
    const x0=Math.max(0,Math.floor((x-span-minX)/dx)),x1=Math.min(width-1,Math.ceil((x+span-minX)/dx))
    const z0=Math.max(0,Math.floor((z-span-minZ)/dz)),z1=Math.min(height-1,Math.ceil((z+span-minZ)/dz))
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const k=j*width+i, d=(data[4*k]-128)/127
      if(d<=0)continue
      const rx=minX+i*dx-x,rz=minZ+j*dz-z
      const cross=rx*az-rz*ax,along=rx*ax+rz*az
      const a=(along-tail)/L,b=(cross-sx)/w
      const ny=data[k*4+1]-128,nz=data[k*4+2]-128
      const side=(ny*az-nz*ax)/127
      // Slip along the actual contour. The compressed front feeds
      // two fast shoulders which detach near the downstream edge.
      const contour=(1-smooth((d-.014)/(.81*r)))*(1-smooth((Math.hypot(rx,rz)-radius*1.07)/(.77*r)))
      if(contour>0){
        const nx=ny/127,nn=nz/127
        const push=drive*(1.15+.54*Math.abs(side))*side
        const part=.81*contour
        vx[k]+=part*(-nn*push-vx[k])
        vz[k]+=part*(nx*push-vz[k])
        const contact=smooth(d/.022)*(1-smooth((d-.026)/.125))
        const flank=Math.abs(side)*smooth((along/r+1.13)/.68)
        emit[k]=Math.max(emit[k],contact*contour*(.22+.78*flank)*smooth(drive/.28))
      }
      if(a<=0||a>=4.5||Math.abs(b)>=3.6)continue
      // Curl of -A * lateral * exp(-b^2 / 2) * a^2 * exp(2-2a).
      // At the centre the current returns to the stone. The two
      // outside lobes carry the same flow downstream again.
      const g=Math.exp(-.5*b*b+2.-2.*a)
      const core=a*a*g
      const gain=strength*drive*(shedding?.25:1.22)*(1-smooth((a-3.4)/1.1))
      const turn=gain*core*(b*b-1)
      const bend=gain*2*a*(1-a)*g*b*w/L
      const slow=clamp((shedding?.58:1.48)*core*strength,0,.94)
      vx[k]=vx[k]*(1-slow)+ax*turn+az*bend
      vz[k]=vz[k]*(1-slow)+az*turn-ax*bend
      const separation=core*Math.abs(b)*smooth(drive/.24)*(1-smooth((a-.64)/1.87))
      emit[k]=Math.max(emit[k],1.69*separation*strength)
    }
  }
  // Use the available velocity precision also on a slow reach.
  let peak=.25
  for(let i=0;i<n;i++)peak=Math.max(peak,Math.hypot(vx[i],vz[i]))
  let k=0
  const surface=currentMap({minX,minZ,maxX,maxZ,width,height,range:peak*1.015,
    sample(x,z,out){
      const id=k++, q=id*4
      const d=(data[q]-128)/127
      const i=Math.round(clamp((x-field.minX)*ix,0,field.width-1))
      const j=Math.round(clamp((z-field.minZ)*iz,0,field.height-1))
      const t=j*field.width+i
      out.sun=sampleCurrent(field,x,z,tmp).sun
      if(field.mobility)out.mobility=tmp.mobility
      if(d<=0){out.depth=0;return}
      // Preserve a wet skin where a coarse depth cell still describes
      // the stone. Gradually restore normal flow away from the contact.
      const nx=(data[q+1]-128)/127,nz=(data[q+2]-128)/127
      const v=(vx[id]*nx+vz[id]*nz)*(1-smooth((d-.008)/.068))
      out.x=vx[id]-v*nx
      out.z=vz[id]-v*nz
      if(field.depth)out.depth=Math.max(.018,field.depth[t]/255)
      const slip=smooth(Math.hypot(out.x,out.z)/.31)
      const shelf=smooth(d/.035)*(1-smooth((d-.04)/.109))*(rest?rest.data[q+3]/255:1)
      out.foam=Math.max(emit[id],shelf*slip*(.13+.44*data[q+3]/255))
    }})
  surface.stoneFlow=true
  if(rest?.count)surface.head=rest
  if(sources.length)surface.shedding=sources
  return surface
}
