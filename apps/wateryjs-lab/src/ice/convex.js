// Convex solids cut by planes. Ice breaks along nearly flat faces, so a tower
// is a box and a list of cuts. Points are flat xyz arrays in metres.

const near=1e-7
/** Axis-aligned box as six faces. Face: {n:[x,y,z], pts:[x,y,z,...], kind}. */
export function box(x0,y0,z0,x1,y1,z1,kind=0){
  const f=(n,...c)=>({n,kind,pts:c.flatMap(i=>[i&1?x1:x0,i&2?y1:y0,i&4?z1:z0])})
  return [f([-1,0,0],0,4,6,2),f([1,0,0],1,3,7,5),f([0,-1,0],0,1,5,4),
    f([0,1,0],2,6,7,3),f([0,0,-1],0,2,3,1),f([0,0,1],4,5,7,6)]
}
// Keep the part of one polygon with n·p <= d. New corners go into `seam`.
function trim(pts,nx,ny,nz,d,seam){
  const out=[]
  let k=pts.length-3,px=pts[k],py=pts[k+1],pz=pts[k+2],a=nx*px+ny*py+nz*pz-d
  for(let i=0;i<pts.length;i+=3){
    const x=pts[i],y=pts[i+1],z=pts[i+2],b=nx*x+ny*y+nz*z-d
    if((a>near&&b<-near)||(a<-near&&b>near)){
      const t=a/(a-b),qx=px+(x-px)*t,qy=py+(y-py)*t,qz=pz+(z-pz)*t
      out.push(qx,qy,qz);seam?.push(qx,qy,qz)
    }
    if(b<=near){
      out.push(x,y,z)
      if(b>=-near)seam?.push(x,y,z)
    }
    px=x;py=y;pz=z;a=b
  }
  return out.length>=9?out:null
}
/** Keep the half with n·p <= d. Returns a new solid, or null if nothing is left. */
export function clip(solid,n,d,kind=0){
  const [nx,ny,nz]=n
  let cut=false,left=false
  for(const f of solid)for(let i=0;i<f.pts.length;i+=3){
    const s=nx*f.pts[i]+ny*f.pts[i+1]+nz*f.pts[i+2]-d
    if(s>near)cut=true
    else if(s<-near)left=true
  }
  if(!left)return null
  if(!cut)return solid
  const seam=[],out=[]
  for(const f of solid){
    const pts=trim(f.pts,nx,ny,nz,d,seam)
    if(pts)out.push({...f,pts})
  }
  // The seam corners of a convex solid form one ring around their centre.
  const ring=[]
  for(let i=0;i<seam.length;i+=3){
    let twin=false
    for(let j=0;j<ring.length&&!twin;j+=3)twin=Math.abs(ring[j]-seam[i])+Math.abs(ring[j+1]-seam[i+1])+Math.abs(ring[j+2]-seam[i+2])<1e-5
    if(!twin)ring.push(seam[i],seam[i+1],seam[i+2])
  }
  const m=ring.length/3
  if(m<3)return out.length>3?out:null
  let cx=0,cy=0,cz=0
  for(let i=0;i<ring.length;i+=3){cx+=ring[i]/m;cy+=ring[i+1]/m;cz+=ring[i+2]/m}
  const [u,v]=basis(n)
  const order=Array.from({length:m},(_,i)=>{
    const x=ring[3*i]-cx,y=ring[3*i+1]-cy,z=ring[3*i+2]-cz
    return [Math.atan2(x*v[0]+y*v[1]+z*v[2],x*u[0]+y*u[1]+z*u[2]),i]
  }).sort((a,b)=>a[0]-b[0])
  out.push({n:[nx,ny,nz],kind,pts:order.flatMap(([,i])=>[ring[3*i],ring[3*i+1],ring[3*i+2]])})
  return out
}
/** Both halves of a solid, each with its own face along the cut. */
export function split(solid,n,d,kind=0){
  return [clip(solid,n,d,kind),clip(solid,n.map(v=>-v),-d,kind)]
}
/** u × v = n, all of unit length. */
export function basis(n){
  const [x,y,z]=n,a=Math.abs(y)<.9?[0,1,0]:[1,0,0]
  let u=[a[1]*z-a[2]*y,a[2]*x-a[0]*z,a[0]*y-a[1]*x]
  const l=Math.hypot(...u)
  u=u.map(v=>v/l)
  return [u,[y*u[2]-z*u[1],z*u[0]-x*u[2],x*u[1]-y*u[0]]]
}
export function unit(x,y,z){const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l]}
/** Signed volume and centre of mass of a closed solid. */
export function measure(solid){
  let volume=0,x=0,y=0,z=0
  for(const {pts:p} of solid)for(let i=3;i+5<p.length;i+=3){
    const v=(p[0]*(p[i+1]*p[i+5]-p[i+2]*p[i+4])+p[1]*(p[i+2]*p[i+3]-p[i]*p[i+5])+p[2]*(p[i]*p[i+4]-p[i+1]*p[i+3]))/6
    volume+=v
    x+=v*(p[0]+p[i]+p[i+3])/4;y+=v*(p[1]+p[i+1]+p[i+4])/4;z+=v*(p[2]+p[i+2]+p[i+5])/4
  }
  return {volume,x:x/volume,y:y/volume,z:z/volume}
}
export function bounds(solid,out=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]){
  for(const {pts} of solid)for(let i=0;i<pts.length;i+=3)for(let k=0;k<3;k++){
    out[k]=Math.min(out[k],pts[i+k]);out[k+3]=Math.max(out[k+3],pts[i+k])
  }
  return out
}
/** Largest n·p on the solid. */
export function support(solid,n){
  let best=-Infinity
  for(const {pts} of solid)for(let i=0;i<pts.length;i+=3)best=Math.max(best,n[0]*pts[i]+n[1]*pts[i+1]+n[2]*pts[i+2])
  return best
}
/** Cut every face along the same world grid. Neighbouring faces then share all
 * corners of their common edge, so a displacement by position stays closed. */
export function grid(pts,step){
  let list=[pts]
  for(let axis=0;axis<3;axis++){
    const h=Array.isArray(step)?step[axis]:step,next=[],n=[0,0,0],back=[0,0,0]
    n[axis]=1;back[axis]=-1
    for(let p of list){
      let lo=Infinity,hi=-Infinity
      for(let i=axis;i<p.length;i+=3){lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i])}
      for(let k=Math.floor(lo/h+1e-4)+1;k*h<hi-1e-4*h&&p;k++){
        const a=trim(p,...n,k*h)
        if(a)next.push(a)
        p=trim(p,...back,-k*h)
      }
      if(p)next.push(p)
    }
    list=next
  }
  return list
}

// Gather faces into one indexed geometry. `shape(p,out)` displaces a point,
// `paint(p,q,n,face)` returns eight numbers: ice vec4, then colour rgb
// and one spare. Normals break at the edge of a face.
export function createMesher(shape,paint){
  const position=[],normal=[],ice=[],color=[],index=[],q=[0,0,0],at=[0,0,0]
  // `paint` also gets the solid, for how far light has to go through it.
  function add(solid,step){
    const start=index.length
    for(const face of solid){
      if(face.hidden)continue
      const seen=new Map(),first=position.length/3,begin=index.length,source=[]
      const o=face.pts,[ox,oy,oz]=o
      for(const p of step?grid(o,step):[o]){
        const ids=[]
        for(let i=0;i<p.length;i+=3){
          const key=(Math.round((p[i]-ox)*64+65536)*131072+Math.round((p[i+1]-oy)*64+65536))*131072+Math.round((p[i+2]-oz)*64+65536)
          let id=seen.get(key)
          if(id===undefined){
            id=position.length/3;seen.set(key,id)
            at[0]=p[i];at[1]=p[i+1];at[2]=p[i+2]
            shape(at,q,face)
            position.push(q[0],q[1],q[2]);normal.push(0,0,0)
            source.push(p[i],p[i+1],p[i+2])
          }
          if(id!==ids[ids.length-1]&&id!==ids[0])ids.push(id)
        }
        for(let i=2;i<ids.length;i++)index.push(ids[0],ids[i-1],ids[i])
      }
      crease(begin,first,source)
      for(let id=first,j=0;id<position.length/3;id++,j+=3){
        let x=normal[3*id],y=normal[3*id+1],z=normal[3*id+2]
        if(!(x*x+y*y+z*z>.5))[x,y,z]=face.n
        at[0]=source[j];at[1]=source[j+1];at[2]=source[j+2]
        q[0]=position[3*id];q[1]=position[3*id+1];q[2]=position[3*id+2]
        const v=paint(at,q,[x,y,z],face,solid)
        ice.push(v[0],v[1],v[2],v[3]);color.push(v[4],v[5],v[6])
      }
    }
    return {start,count:index.length-start}
  }
  // Broken ice has edges inside a face as well. A corner is smooth only with
  // those neighbours that lean less than 30 degrees from its own triangle.
  function crease(from,first,source){
    const count=position.length/3-first,tris=(index.length-from)/3,flat=new Float32Array(3*tris)
    const start=new Int32Array(count+1),list=new Int32Array(3*tris)
    for(let i=from;i<index.length;i++)start[index[i]-first+1]++
    for(let i=0;i<count;i++)start[i+1]+=start[i]
    const fill=start.slice()
    for(let t=0;t<tris;t++){
      const i=from+3*t,a=3*index[i],b=3*index[i+1],c=3*index[i+2]
      const ux=position[b]-position[a],uy=position[b+1]-position[a+1],uz=position[b+2]-position[a+2]
      const vx=position[c]-position[a],vy=position[c+1]-position[a+1],vz=position[c+2]-position[a+2]
      flat[3*t]=uy*vz-uz*vy;flat[3*t+1]=uz*vx-ux*vz;flat[3*t+2]=ux*vy-uy*vx
      for(let k=0;k<3;k++)list[fill[index[i+k]-first]++]=t
    }
    const size=Float32Array.from({length:tris},(_,t)=>Math.hypot(flat[3*t],flat[3*t+1],flat[3*t+2])+1e-12)
    for(let v=0;v<count;v++){
      const id=first+v,a=start[v],b=start[v+1]
      let groups=null
      for(let i=a;i<b;i++){
        const t=list[i]
        let mask=0,x=0,y=0,z=0
        for(let j=a;j<b;j++){
          const q=list[j]
          if(j!==i&&flat[3*t]*flat[3*q]+flat[3*t+1]*flat[3*q+1]+flat[3*t+2]*flat[3*q+2]<.866*size[t]*size[q])continue
          mask|=1<<(j-a&31);x+=flat[3*q];y+=flat[3*q+1];z+=flat[3*q+2]
        }
        let use=id
        if(!groups)groups=new Map([[mask,id]])
        else if(groups.has(mask))use=groups.get(mask)
        else{
          use=position.length/3;groups.set(mask,use)
          position.push(position[3*id],position[3*id+1],position[3*id+2]);normal.push(0,0,0)
          source.push(source[3*v],source[3*v+1],source[3*v+2])
        }
        const l=Math.hypot(x,y,z)||1
        normal[3*use]=x/l;normal[3*use+1]=y/l;normal[3*use+2]=z/l
        if(use!==id)for(let k=0;k<3;k++)if(index[from+3*t+k]===id)index[from+3*t+k]=use
      }
    }
  }
  return {add,position,normal,ice,color,index}
}
