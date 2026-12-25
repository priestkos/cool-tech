import { sampleCurrent } from './current.js'

// Water level around fixed obstacles in a current. Unlike the moving
// contacts, nothing here changes with time, so the whole answer is baked
// once and any number of stones, posts or roots cost the same to draw.
// Distances in metres, velocities in m/s, world XZ.
const half=.0509858 // 1/2g, s²/m
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(x,hi))
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}

// Nearest point of a section's contour. Water counts as positive.
function contourDistance(rings,x,z,out){
  let best=Infinity,inside=false,bx=0,bz=0
  for(const ring of rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const az=ring[j][0],ax=ring[j][1],cz=ring[i][0],cx=ring[i][1]
    const dx=cx-ax,dz=cz-az
    const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1))
    const px=x-ax-t*dx,pz=z-az-t*dz,d=px*px+pz*pz
    if(d<best){best=d;bx=px;bz=pz}
    if((az>z)!==(cz>z)&&x<(cx-ax)*(z-az)/(cz-az)+ax)inside=!inside
  }
  const d=Math.sqrt(best),side=inside?-1:1
  out.d=side*d
  out.nx=d>1e-6?side*bx/d:0;out.nz=d>1e-6?side*bz/d:0
  return out
}

/**
 * Pressure head of a steady current past many fixed obstacles. Each one
 * deflects its approach flow as a dipole. The velocities are added before
 * Bernoulli is applied, so two stones close together speed the water up
 * between them and the level drops through the gap. The flow separates in
 * the lee: base suction replaces the rise of the ideal flow.
 * sample(x,z,out) returns head in metres and the foam roles bow, shear, lee
 * and near, each 0–1, plus `gap` in metres to the closest contour (negative
 * inside a stone) with its outward normal nx, nz. Optional `depthAt(x,z)` (metres below the level) keeps
 * the drawdown inside a shallow margin.
 */
export function obstacleHead({field,obstacles=[],flow=1,strength=1,limit=.08,smallest=0,depthAt=null}={}){
  if(!field?.data||!Array.isArray(obstacles)||![flow,strength,limit,smallest].every(Number.isFinite)||
    flow<0||strength<0||strength>2||limit<=0||
    depthAt!=null&&typeof depthAt!=='function')throw new RangeError('Expected a current map and obstacle sections')
  const sites=[],v={}
  for(const stone of obstacles){
    const {s:z,y:x,radius,resistance=1}=stone
    if(![x,z,radius,resistance].every(Number.isFinite)||radius<=0||resistance<0||resistance>1)
      throw new RangeError('Expected a stoneSection or circular obstacle')
    if(!resistance||radius<smallest)continue
    // Approach speed. The ring gives the direction. Its slow lee and the
    // stagnant bow say little about the stream, so ask upstream as well.
    let ax=0,az=0,n=0
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8
      sampleCurrent(field,x+1.4*radius*Math.cos(a),z+1.4*radius*Math.sin(a),v)
      if(v.x*v.x+v.z*v.z<.0004)continue
      ax+=v.x;az+=v.z;n++
    }
    let speed=Math.hypot(ax,az)
    if(n<2||speed<.02*n)continue
    ax/=speed;az/=speed;speed/=n
    let ahead=0,hits=0
    for(let i=-2;i<=2;i++){
      const c=Math.cos(.36*i),q=Math.sin(.36*i)
      sampleCurrent(field,x-(ax*c-az*q)*radius*1.7,z-(az*c+ax*q)*radius*1.7,v)
      const along=v.x*ax+v.z*az
      if(along>.02){ahead+=along;hits++}
    }
    if(hits>1)speed=Math.max(speed,ahead/hits)
    speed=Math.min(2.2,speed*flow)
    const rings=stone.contours?.every?.(r=>Array.isArray(r?.[0]))?stone.contours:null
    let wide=radius,long=radius,cx=x,cz=z
    if(rings){
      let l=Infinity,r=-Infinity,b=Infinity,f=-Infinity
      for(const ring of rings)for(const [pz,px] of ring){
        const c=(px-x)*az-(pz-z)*ax,a=(px-x)*ax+(pz-z)*az
        l=Math.min(l,c);r=Math.max(r,c);b=Math.min(b,a);f=Math.max(f,a)
      }
      wide=Math.max(.01,(r-l)/2);long=Math.max(.01,(f-b)/2)
      cx+=az*(l+r)/2+ax*(b+f)/2;cz+=az*(b+f)/2-ax*(l+r)/2
    }
    const size=.5*(wide+long)
    sites.push({x:cx,z:cz,ax,az,speed,rings,radius,wide,long,size,resistance,
      span:Math.max(wide,long,rings?0:radius)+3*size,
      // Shoulder speed of an ellipse is U(1+b/a). The boundary layer lets
      // go before that, hence about half the ideal excess.
      slip:.48*clamp(wide/long,.5,1.5)})
  }
  const hit={}
  function sample(x,z,out={}){
    let sum=0,ux=0,uz=0,dx=0,dz=0,base=0,lee=0,bow=0,shear=0,eddy=0,near=0,gap=Infinity,gx=0,gz=0
    for(const o of sites){
      const rx=x-o.x,rz=z-o.z
      if(Math.abs(rx)>o.span||Math.abs(rz)>o.span)continue
      const cross=rx*o.az-rz*o.ax,along=rx*o.ax+rz*o.az
      let ex=cross/(o.wide*o.wide),ez=along/(o.long*o.long)
      const el=Math.hypot(ex,ez)||1
      let nx=(ex*o.az+ez*o.ax)/el,nz=(ez*o.az-ex*o.ax)/el,d
      if(o.rings){
        // Facets of a coarse stone would print their edges into the water.
        contourDistance(o.rings,x,z,hit)
        d=hit.d
        nx=.6*nx+.4*hit.nx;nz=.6*nz+.4*hit.nz
        const l=Math.hypot(nx,nz)||1
        nx/=l;nz/=l
        if(d<gap){gap=d;gx=hit.nx;gz=hit.nz}
      }else{
        d=Math.hypot(rx,rz)-o.radius
        if(d<gap){const l=d+o.radius||1;gap=d;gx=rx/l;gz=rz/l}
      }
      d=Math.max(0,d)
      const fade=1-smooth((d/o.size-1.3)/1.5)
      if(!fade)continue
      const facing=nx*o.ax+nz*o.az
      const s=o.size/(o.size+d),w=s*s*fade,U=o.speed
      sum+=w;ux+=w*U*o.ax;uz+=w*U*o.az
      const un=U*facing,gain=w*o.resistance
      dx+=gain*(-un*nx+o.slip*(U*o.ax-un*nx))
      dz+=gain*(-un*nz+o.slip*(U*o.az-un*nz))
      // The dead water reaches further downstream than the cushion.
      const tail=o.size/(o.size+.55*d),behind=smooth((facing-.02)/.6)*fade*o.resistance
      base=Math.min(base,-.62*U*U*tail*tail*behind)
      lee=Math.max(lee,behind)
      const close=1-smooth(d/(.1+.45*o.size)),active=smooth(U/.24)
      bow=Math.max(bow,close*active*smooth((-facing-.45)/.45))
      shear=Math.max(shear,close*active*smooth((facing+.5)/.4)*(1-smooth((facing-.2)/.45)))
      eddy=Math.max(eddy,close*active*smooth((facing-.3)/.5))
      near=Math.max(near,close*smooth(U/.12))
    }
    let h=0
    if(sum>1e-6){
      ux/=sum;uz/=sum
      const u2=ux*ux+uz*uz,ideal=Math.max(-3*u2,u2-(ux+dx)**2-(uz+dz)**2)
      h=half*strength*(ideal+(Math.min(ideal,base)-ideal)*lee)
    }
    h=limit*Math.tanh(h/limit)
    // A thin film thins further but does not drain off the gravel.
    // Nor does a pile stand on it: without depth there is no discharge, and
    // the two sides of a stone at the bank would meet in a step.
    if(depthAt){
      const depth=Math.max(0,depthAt(x,z))
      h=h<0?Math.max(h,-.4*depth):h*smooth(depth/.1)
    }
    out.head=h
    out.bow=bow;out.shear=shear;out.lee=eddy;out.near=near
    out.gap=gap;out.nx=gx;out.nz=gz
    return out
  }
  return {sites,sample}
}

// Several stones, or a stone and the bank, can put a crest and a trough a
// hand apart. Water does not stand in such a step: move level downhill where
// it is steeper than `steep` (rise over run), then round off the creases.
// `dz` takes the row. Gentle slopes keep their shape.
export function easeLevel(level,width,height,dx,dz,steep,passes=80){
  const active=[]
  for(let j=1,k;j<height-2;j++)for(let i=1;i<width-2;i++){
    k=j*width+i
    if(level[k]||level[k+1]||level[k+width])active.push(k)
  }
  const limX=steep*dx,limZ=Float32Array.from({length:height-1},(_,j)=>steep*dz(j)),last=active.length-1
  const ease=(k,to,lim)=>{
    const d=level[to]-level[k]
    if(d>lim){const move=.25*(d-lim);level[k]+=move;level[to]-=move}
    else if(d<-lim){const move=.25*(d+lim);level[k]+=move;level[to]-=move}
  }
  for(let pass=0;pass<passes;pass++)for(let n=0;n<=last;n++){
    // Alternate the sweep, or the level creeps towards one corner.
    const k=active[pass&1?last-n:n]
    ease(k,k+1,limX);ease(k,k+width,limZ[k/width|0])
  }
  for(let pass=0;pass<4;pass++){
    const raw=level.slice()
    for(const k of active)level[k]=.5*raw[k]+.125*(raw[k-1]+raw[k+1]+raw[k-width]+raw[k+width])
  }
  return level
}

// Foam held at a stone: a thin line at the bow, more where the shear layer
// leaves the shoulders, rafts in the dead water, next to nothing between.
export function stoneFoam({bow,shear,lee,near}){
  return 1-near*(1-clamp(.05+.40*bow+.62*shear+.62*lee))
}

/**
 * Bake obstacleHead on the grid of a shoreField as bytes: head, its X and Z
 * slope, and the share of contact foam. `peak` and `slope` scale the first
 * three at unit flow. Attach the result as `field.head` next to a bank of
 * the same grid. stoneCurrent() does both. `steep` limits the slope of the
 * level (rise over run), where a crest and a trough share a narrow gap.
 */
export function stoneHead({field,bank,obstacles=[],strength=1,depthAt=null,steep=Infinity}={}){
  if(!bank)throw new RangeError('Expected the bank whose grid carries the head')
  if(!(steep>0))throw new RangeError('Expected a positive slope limit')
  const {minX,minZ,maxX,maxZ,width,height}=bank,n=width*height
  const dx=(maxX-minX)/(width-1),dz=(maxZ-minZ)/(height-1)
  const flow=obstacleHead({field,obstacles,strength,depthAt,smallest:Math.max(dx,dz)})
  const raw=new Float32Array(n),foam=new Float32Array(n).fill(1),soft=new Float32Array(n),out={}
  for(let j=0,k=0;j<height;j++)for(let i=0;i<width;i++,k++){
    flow.sample(minX+i*dx,minZ+j*dz,out)
    raw[k]=out.head;foam[k]=stoneFoam(out)
    soft[k]=1-smooth((out.gap+.01)/.04)
  }
  // Half a cell of blur hides the kinks along the stone's axes.
  const level=raw.slice(),sx=new Float32Array(n),sz=new Float32Array(n)
  for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
    const k=j*width+i
    level[k]=.36*raw[k]+.12*(raw[k-1]+raw[k+1]+raw[k-width]+raw[k+width])+
      .04*(raw[k-width-1]+raw[k-width+1]+raw[k+width-1]+raw[k+width+1])
  }
  // Bow and lee meet across a slender tip. Under the stone the level is
  // free, so let it even out there instead of showing a step beside it.
  for(let pass=0;pass<24;pass++){
    raw.set(level)
    for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
      const k=j*width+i
      if(soft[k])level[k]+=.8*soft[k]*(.25*(raw[k-1]+raw[k+1]+raw[k-width]+raw[k+width])-raw[k])
    }
  }
  if(steep<Infinity)easeLevel(level,width,height,dx,()=>dz,steep)
  let peak=1e-6,slope=1e-6
  for(let j=1;j<height-1;j++)for(let i=1;i<width-1;i++){
    const k=j*width+i
    sx[k]=(level[k+1]-level[k-1])/(2*dx);sz[k]=(level[k+width]-level[k-width])/(2*dz)
    peak=Math.max(peak,Math.abs(level[k]))
    slope=Math.max(slope,Math.abs(sx[k]),Math.abs(sz[k]))
  }
  slope=Math.min(.6,slope)
  const data=new Uint8Array(4*n),code=x=>Math.round(128+127*clamp(x,-1,1))
  for(let k=0;k<n;k++){
    data[4*k]=code(level[k]/peak)
    data[4*k+1]=code(sx[k]/slope);data[4*k+2]=code(sz[k]/slope)
    data[4*k+3]=Math.round(255*foam[k])
  }
  return {minX,minZ,maxX,maxZ,width,height,data,peak,slope,count:flow.sites.length}
}

// The cushion breathes: three slow beats at incommensurate places. Whole
// cycles per 100 s, the period of the shader clock. Same as waRestAt.
// `depth` scales the swing; `head.breath` (default 1) sets it for a page.
export function headBreath(x,z,seconds,depth=1){
  const t=seconds%100
  return 1+depth*(.17*Math.sin(2.07345115*t+9.1*x-6.3*z)+.13*Math.sin(1.31946891*t-5.2*x-11.7*z)+
    .08*Math.sin(3.20442451*t+17.3*x+4.9*z))
}

// CPU twin of waRestAt().x in metres at unit flow.
export function sampleHead(head,x,z,seconds){
  const {minX,minZ,maxX,maxZ,width:w,height:h,data}=head
  const u=(x-minX)*(w-1)/(maxX-minX),v=(z-minZ)*(h-1)/(maxZ-minZ)
  const edge=Math.min((u+.5)/w,(v+.5)/h,(w-.5-u)/w,(h-.5-v)/h)
  if(!(edge>0))return 0
  const i=clamp(Math.floor(u),0,w-2),j=clamp(Math.floor(v),0,h-2),a=clamp(u-i),b=clamp(v-j),k=4*(i+w*j)
  const q=(1-b)*((1-a)*data[k]+a*data[k+4])+b*((1-a)*data[k+4*w]+a*data[k+4*w+4])
  return (q-128)/127*head.peak*smooth(edge/.022)*headBreath(x,z,seconds,head.breath??1)
}

// Only a fixed bank on the same grid can share its texture with the head.
export function headFor(field,bank){
  const head=field?.head
  return head&&bank&&!bank.select&&head.width===bank.width&&head.height===bank.height&&
    head.minX===bank.minX&&head.maxX===bank.maxX&&head.minZ===bank.minZ&&head.maxZ===bank.maxZ?head:null
}
