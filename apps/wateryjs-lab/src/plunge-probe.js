// Short fixed caches keep a probe near the cost of the intersected cells.
// Adjacent corners cannot alias, even at the 512 x 512 grid limit.
function cache(evaluate, across, along){
  const size=across*along
  const data=new Float32Array(10*size), keys=new Uint32Array(size), stamps=new Uint32Array(size)
  function vertex(i,j,t,stamp){
    const slot=(j%along)*across+i%across,key=j*512+i,offset=10*slot
    if(stamps[slot]!==stamp||keys[slot]!==key){
      evaluate(i,j,t,data,offset)
      stamps[slot]=stamp;keys[slot]=key
    }
    return offset
  }
  return {data,vertex,stamps}
}

const pad=.000002
const sat=x=>Math.min(1,Math.max(0,x))
const between=(p,a,b,c,d)=>p+pad>=Math.min(a,b,c,d)&&p-pad<=Math.max(a,b,c,d)
const blend=(v,a,b,c,w,u,f,k)=>w*v[a+k]+u*v[b+k]+f*v[c+k]

export function createCascadeProbe({columns,rows,poolRows,headRows,stations,rest,lips,approach,
  bed,limits,prepare,fall,pool}){
  const sheet=cache(fall,32,Math.min(rows,256)), basin=cache(pool,32,16)
  const railX=(i,j)=>j<headRows?approach[4*(j*columns+i)]:lips[i].x
  const railZ=(i,j)=>j<headRows?approach[4*(j*columns+i)+1]:lips[i].z
  const near=new Float64Array(headRows).fill(Infinity),far=new Float64Array(headRows).fill(-Infinity)
  for(let j=0;j<headRows;j++)for(let i=0;i<columns;i++){
    near[j]=Math.min(near[j],railZ(i,j),railZ(i,j+1))
    far[j]=Math.max(far[j],railZ(i,j),railZ(i,j+1))
  }

  // At fractional row f, z = lip.z + f * (duration * vz + .013 * noise).
  // Bound the entire launch history, including folds and disconnected jets.
  const path=lips.map(l=>{
    const v={low:.48,high:Infinity,duration:Infinity}
    limits?.(l,v)
    return {x:l.x,z:l.z,...v,dx:0,dzMin:0,dzMax:0}
  })
  let minZ=Infinity,maxZ=-Infinity
  for(const p of path){
    minZ=Math.min(minZ,p.z-.014)
    maxZ=Math.max(maxZ,p.z+p.duration*p.high+.014)
  }
  let clock,stamp=0
  function sync(t){
    if(t===clock)return
    if(!Number.isFinite(t))throw RangeError('Invalid cascade time')
    const durations=prepare(t)
    for(let i=0;i<columns;i++){
      const d=durations[i],p=path[i]
      p.dx=.212*d+.0071
      p.dzMin=p.low*d-.013
      p.dzMax=Number.isFinite(p.high)?p.high*d+.013:Infinity
    }
    if(++stamp>0xffffffff){sheet.stamps.fill(0);basin.stamps.fill(0);stamp=1}
    clock=t
  }
  let count=0,x,z,ground
  const hits=[]
  function triangle(v,a,b,c,jet){
    const ax=v[a],az=v[a+2],bx=v[b]-ax,bz=v[b+2]-az,cx=v[c]-ax,cz=v[c+2]-az
    const det=bx*cz-bz*cx
    if(Math.abs(det)<1e-18)return
    const u=((x-ax)*cz-(z-az)*cx)/det,f=(bx*(z-az)-bz*(x-ax))/det,w=1-u-f
    if(Math.min(u,f,w)<-1e-9||blend(v,a,b,c,w,u,f,5)<0)return
    const top=blend(v,a,b,c,w,u,f,1)
    if(top<=ground)return
    // A negative sentinel anywhere on the upstream triangle means the
    // stream is still supported by the ledge. Never interpolate a flag.
    const bottom=Math.min(v[a+9],v[b+9],v[c+9])<0?ground:Math.max(ground,top-blend(v,a,b,c,w,u,f,9))
    if(bottom>=top)return
    const h=hits[count]??{}
    let n=count++
    while(n&&hits[n-1].bottom>bottom){hits[n]=hits[n-1];n--}
    hits[n]=h
    h.top=top;h.bottom=bottom
    const ay=v[a+1],by=v[b+1]-ay,cy=v[c+1]-ay
    const nx=by*cz-bz*cy,nz=bx*cy-by*cx
    const ad=Math.abs(det)
    h.topScale=ad/Math.sqrt(nx*nx+det*det+nz*nz)
    if(bottom>ground){
      const lby=by-(v[b+9]-v[a+9]),lcy=cy-(v[c+9]-v[a+9])
      const lnx=lby*cz-bz*lcy,lnz=bx*lcy-lby*cx
      h.botScale=ad/Math.sqrt(lnx*lnx+det*det+lnz*lnz)
    }
    h.vx=blend(v,a,b,c,w,u,f,6);h.vy=blend(v,a,b,c,w,u,f,7);h.vz=blend(v,a,b,c,w,u,f,8)
    const raw=blend(v,a,b,c,w,u,f,3)
    h.foam=jet?sat((raw-.37)/.63):raw
  }
  function quad(grid,i,j){
    const {vertex,data:v}=grid
    const a=vertex(i,j,clock,stamp),b=vertex(i,j+1,clock,stamp)
    const c=vertex(i+1,j,clock,stamp),d=vertex(i+1,j+1,clock,stamp)
    if(!between(x,v[a],v[b],v[c],v[d])||!between(z,v[a+2],v[b+2],v[c+2],v[d+2]))return
    triangle(v,a,b,c,grid===sheet)
    triangle(v,b,d,c,grid===sheet)
  }
  function sample(t){
    if(z>=stations[0]&&z<=stations[poolRows-1]){
      let lo=0,hi=poolRows-1
      while(hi-lo>1){const mid=(lo+hi)>>1;if(stations[mid]<=z)lo=mid;else hi=mid}
      const u=(z-stations[lo])/(stations[hi]-stations[lo])
      const a=lo*columns*4,b=a+columns*4,k=(columns-1)*4
      const start=(1-u)*rest[a]+u*rest[b],end=(1-u)*rest[a+k]+u*rest[b+k]
      if(x>=start-pad&&x<=end+pad&&end>start){
        sync(t)
        const i=Math.floor((columns-1)*(x-start)/(end-start))
        for(let l=Math.max(0,i-1);l<=Math.min(columns-2,i+1);l++)quad(basin,l,lo)
      }
    }
    for(let j=0;j<headRows;j++){
      if(z<near[j]-pad||z>far[j]+pad)continue
      for(let i=0;i<columns-1;i++){
        if(!between(x,railX(i,j),railX(i+1,j),railX(i,j+1),railX(i+1,j+1))||
           !between(z,railZ(i,j),railZ(i+1,j),railZ(i,j+1),railZ(i+1,j+1)))continue
        sync(t)
        quad(sheet,i,j)
      }
    }
    if(z<minZ||z>maxZ)return
    sync(t)
    const span=rows-1-headRows
    for(let i=0;i<columns-1;i++){
      const p=path[i],q=path[i+1]
      if(x<Math.min(p.x-p.dx,q.x-q.dx)||x>Math.max(p.x+p.dx,q.x+q.dx))continue
      const start=Math.min(p.z,q.z), end=Math.max(p.z,q.z)
      const low=Math.min(p.dzMin,q.dzMin),high=Math.max(p.dzMax,q.dzMax)
      if(z+pad<start-.013||z-pad>end+high)continue
      const first=Math.max(0,Math.floor(span*(z-end-pad)/high))
      const last=low>0?Math.min(span-1,Math.floor(span*(z-start+pad)/low)):span-1
      for(let j=first;j<=last;j++){
        const f=(j+1)/span
        if(x<Math.min(p.x-p.dx*f,q.x-q.dx*f)-pad||x>Math.max(p.x+p.dx*f,q.x+q.dx*f)+pad)continue
        quad(sheet,i,j+headRows)
      }
    }
  }

  function columnAt(px,y,pz,t,out={}){
    x=px;z=pz;ground=bed(x,z);count=0
    sample(t)
    // Take the union of touching water intervals, preserving actual air
    // pockets. A dry probe reports the next underside as its ceiling.
    // Gap is signed distance to the nearest exposed (non-internal, non-bed) face.
    let top,selected,ceiling=Infinity,floor=ground,layers=0,gap=Infinity
    for(let i=0;i<count;){
      const lo=hits[i],bottom=lo.bottom
      top=hits[i++]
      while(i<count&&hits[i].bottom<=top.top+1e-8){
        if(hits[i].top>top.top)top=hits[i]
        i++
      }
      layers++
      gap=Math.min(gap,Math.abs(y-top.top)*top.topScale)
      if(bottom>ground)gap=Math.min(gap,Math.abs(y-bottom)*lo.botScale)
      if(!selected){
        floor=bottom
        if(y>=bottom&&y<top.top){selected=top;ceiling=top.top}
        else if(y<bottom)ceiling=Math.min(ceiling,bottom)
      }
    }
    const active=selected??top
    out.height=top?.top??-Infinity;out.layers=layers;out.floor=floor;out.bed=ground;out.ceiling=ceiling
    out.wet=!!selected;out.medium=selected?'water':y<ground?'ground':'air'
    out.gap=selected?-Math.max(gap,1e-12):gap
    out.vx=active?.vx??0;out.vy=active?.vy??0;out.vz=active?.vz??0;out.foam=active?.foam??0
    return out
  }
  return {reset(){clock=undefined},columnAt,topAt:(x,z,t,out)=>columnAt(x,Infinity,z,t,out)}
}
