import * as T from 'three'
import {ramp, shardPose} from './fracture.js'

// A shared attribute stream for the two faces and the closed rim. The
// material coordinates never move over the pieces, even after release.
export function createIceSheet(graph,material,thickness=.016) {
  const pos=[],rest=[],normals=[],indexes=[],parts=[]
  const vertex=(x,y,z,side,up,wall=0,nx=0,nz=0)=>{
    pos.push(x,y,z)
    rest.push(x,z,side,wall)
    normals.push(nx,up,nz)
    return pos.length/3-1
  }
  for(const piece of graph.pieces){
    const {polygon,boundaries}=piece
    const start=pos.length/3
    const triStart=indexes.length/3
    const poly=polygon.map(([x,z])=>new T.Vector2(x,z))
    const faces=T.ShapeUtils.triangulateShape(poly,[])
    const h=(x,z)=>thickness*(.42+.64*ramp(.06,.32,Math.hypot(x,z))+.038*Math.sin(35*z+3*x))
    for(const sign of [1,-1]){
      const offset=pos.length/3
      for(const [x,z] of polygon)vertex(x,(sign===1?.231*thickness:.231*thickness-h(x,z)),z,sign,sign)
      for(const [i,j,k] of faces){
        if(sign>0)indexes.push(offset+i,offset+k,offset+j)
        else indexes.push(offset+i,offset+j,offset+k)
      }
    }
    const orient=T.ShapeUtils.isClockWise(poly)?-1:1
    for(let i=0;i<polygon.length;i++){
      const [x,z]=polygon[i],[a,b]=polygon[(i+1)%polygon.length]
      const inv=orient/Math.max(1e-8,Math.hypot(x-a,z-b))
      const nx=(b-z)*inv,nz=(x-a)*inv
      const base=pos.length/3
      const kind=boundaries[i].uses===1?1:2
      for(const [u,v] of [[x,z],[a,b]])for(const top of [1,-1])vertex(u,(top>0?.231*thickness:.231*thickness-h(u,v)),v,top,0,kind,nx,nz)
      indexes.push(base,base+1,base+2,base+1,base+3,base+2)
    }
    parts.push({start,end:pos.length/3,triStart,triEnd:indexes.length/3,piece,root:-1,nodeStart:0,nodeEnd:0,px:0,py:0,pz:0,rx:0,ry:0,rz:0,bend:0,hasFlex:false,dirty:true})
  }
  const geo=new T.BufferGeometry()
  const position=new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage)
  const normal=new T.Float32BufferAttribute(normals,3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',position)
  geo.setAttribute('normal',normal)
  geo.setAttribute('iceRest',new T.Float32BufferAttribute(rest,4))
  geo.setIndex(indexes)
  const mesh=new T.Mesh(geo,material)
  mesh.name='Lake ice · connected edge'
  mesh.frustumCulled=false
  const idx=geo.index.array
  const triCount=idx.length/3
  const triOrder=new Int32Array(triCount)
  const cx=new Float32Array(triCount),cz=new Float32Array(triCount)
  const posArr=position.array
  const normArr=normal.array
  const basePos=new Float64Array(pos)
  const baseNorm=new Float64Array(normals)
  for(let t=0;t<triCount;t++){
    triOrder[t]=t
    const k=t*3,i0=idx[k]*3,i1=idx[k+1]*3,i2=idx[k+2]*3
    cx[t]=(posArr[i0]+posArr[i1]+posArr[i2])/3
    cz[t]=(posArr[i0+2]+posArr[i1+2]+posArr[i2+2])/3
  }
  // Flat per-piece 2D XZ BVH built once over rest topology and refit bottom-up
  // when a piece's XZ transform changes. Parent indices are always < child indices.
  const LEAF_SIZE=4
  const nodeLeftList=[],nodeRightList=[]
  function buildNode(start,end,depth){
    const nodeIdx=nodeLeftList.length
    nodeLeftList.push(0);nodeRightList.push(0)
    if(end-start<=LEAF_SIZE||depth>=60){
      nodeLeftList[nodeIdx]=~start
      nodeRightList[nodeIdx]=end-start
      return nodeIdx
    }
    let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity
    for(let s=start;s<end;s++){
      const t=triOrder[s],x=cx[t],z=cz[t]
      if(x<minX)minX=x;if(x>maxX)maxX=x
      if(z<minZ)minZ=z;if(z>maxZ)maxZ=z
    }
    const useX=(maxX-minX)>=(maxZ-minZ)
    const midVal=useX ? .5*(minX+maxX) : .5*(minZ+maxZ)
    const cArr=useX?cx:cz
    let l=start,r=end-1
    while(l<=r){
      if(cArr[triOrder[l]]<=midVal)l++
      else{const tmp=triOrder[l];triOrder[l]=triOrder[r];triOrder[r]=tmp;r--}
    }
    const mid=(l===start||l===end)?(start+end)>>1:l
    nodeLeftList[nodeIdx]=buildNode(start,mid,depth+1)
    nodeRightList[nodeIdx]=buildNode(mid,end,depth+1)
    return nodeIdx
  }
  for(const part of parts){
    if(part.triEnd<=part.triStart)continue
    part.nodeStart=nodeLeftList.length
    part.root=buildNode(part.triStart,part.triEnd,0)
    part.nodeEnd=nodeLeftList.length
  }
  const nodeLeft=Int32Array.from(nodeLeftList)
  const nodeRight=Int32Array.from(nodeRightList)
  const nodeBounds=new Float32Array(nodeLeft.length*4)
  function refitPart(part){
    const p=position.array
    for(let n=part.nodeEnd-1;n>=part.nodeStart;n--){
      const left=nodeLeft[n],b=n*4
      if(left<0){
        const start=~left,end=start+nodeRight[n]
        let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity
        for(let s=start;s<end;s++){
          const k=triOrder[s]*3,i0=idx[k]*3,i1=idx[k+1]*3,i2=idx[k+2]*3
          const x0=p[i0],x1=p[i1],x2=p[i2]
          const z0=p[i0+2],z1=p[i1+2],z2=p[i2+2]
          minX=Math.min(minX,x0,x1,x2);maxX=Math.max(maxX,x0,x1,x2)
          minZ=Math.min(minZ,z0,z1,z2);maxZ=Math.max(maxZ,z0,z1,z2)
        }
        nodeBounds[b]=minX;nodeBounds[b+1]=maxX
        nodeBounds[b+2]=minZ;nodeBounds[b+3]=maxZ
      }else{
        const lb=left*4,rb=nodeRight[n]*4
        nodeBounds[b]=Math.min(nodeBounds[lb],nodeBounds[rb])
        nodeBounds[b+1]=Math.max(nodeBounds[lb+1],nodeBounds[rb+1])
        nodeBounds[b+2]=Math.min(nodeBounds[lb+2],nodeBounds[rb+2])
        nodeBounds[b+3]=Math.max(nodeBounds[lb+3],nodeBounds[rb+3])
      }
    }
  }
  const stack=new Int32Array(64)
  const transform=new T.Matrix4(),euler=new T.Euler(),e=transform.elements
  const flex=new Float32Array(pos.length/3)
  function loadShape(point){
    for(let pi=0;pi<parts.length;pi++){
      const part=parts[pi]
      let hasFlex=false
      for(let i=part.start;i<part.end;i++){
        const x=basePos[i*3],z=basePos[i*3+2]
        const f=point?1-ramp(.044,.27,Math.hypot((x-point.x)*.86,(z-point.z)*1.24)):
          ramp(-.305,-.017,x)*(1-ramp(.055,.185,Math.abs(z)))*(1-ramp(.016,.16,x))
        flex[i]=f
        if(flex[i]!==0)hasFlex=true
      }
      part.hasFlex=hasFlex
    }
  }
  let previous
  function update(state){
    const relocating=!previous||previous.point!==state.point
    if(relocating)loadShape(state.point)
    if(!relocating&&previous.t===state.t&&previous.bend===state.bend&&
       previous.free===state.free&&previous.detach===state.detach)return
    previous=state
    let moved=false,rotated=false
    for(const part of parts) {
      const {start,end,piece}=part
      const pose=shardPose(piece,state)
      const {x:ox,z:oz}=piece
      const pin=pose.pinned??0
      const load=state.drop*pin
      const lean=(state.pitch+Math.atan(state.bend/state.hinge))*pin
      const rzLean=pose.rz+lean
      const weight=piece.key==='wing'?.036:piece.key==='keel'?.009:0
      const descent=load*Math.max(0,1+(ox-(state.point?.x??0))/state.hinge)+weight*state.drop
      // Pieces outside the load radius stay still while the plate bends.
      const py=pose.y-descent
      const turn=pose.rx!==part.rx||pose.ry!==part.ry||rzLean!==part.rz
      const shift=pose.x!==part.px||pose.z!==part.pz
      const bendChanged=part.hasFlex&&part.bend!==state.bend
      if(!relocating&&!turn&&!shift&&!bendChanged&&py===part.py)continue
      moved=true
      if(turn)rotated=true
      if(turn||shift||(relocating||bendChanged)&&(pose.rx!==0||rzLean!==0))part.dirty=true
      part.px=pose.x;part.py=py;part.pz=pose.z
      part.rx=pose.rx;part.ry=pose.ry;part.rz=rzLean;part.bend=state.bend
      const bend=part.hasFlex?state.bend:0
      // The transform is a rotation about the fragment, never a projective
      // transform. A flexing stationary plate only needs a new Y.
      if(!turn&&!shift&&pose.rx===0&&pose.ry===0&&rzLean===0){
        for(let i=start,k=start*3+1;i<end;i++,k+=3)
          posArr[k]=basePos[k]-bend*flex[i]+pose.y-descent
        continue
      }
      transform.makeRotationFromEuler(euler.set(pose.rx,pose.ry,rzLean))
      const m00=e[0],m01=e[4],m02=e[8],m10=e[1],m11=e[5],m12=e[9],m20=e[2],m21=e[6],m22=e[10]
      for(let i=start,k=start*3;i<end;i++,k+=3){
        const x=basePos[k]-ox,y=basePos[k+1]-bend*flex[i],z=basePos[k+2]-oz
        posArr[k]  =m00*x+m01*y+m02*z+ox+pose.x
        posArr[k+1]=m10*x+m11*y+m12*z+pose.y-descent
        posArr[k+2]=m20*x+m21*y+m22*z+oz+pose.z
      }
      if(turn)for(let k=start*3;k<3*end;k+=3){
        const x=baseNorm[k],y=baseNorm[k+1],z=baseNorm[k+2]
        normArr[k]  =m00*x+m01*y+m02*z
        normArr[k+1]=m10*x+m11*y+m12*z
        normArr[k+2]=m20*x+m21*y+m22*z
      }
    }
    if(moved)position.needsUpdate=true
    if(rotated)normal.needsUpdate=true
  }
  // Query the actual triangles, including tilted and translated fragments.
  // The host can therefore distinguish a newly opened gap from an intact
  // patch at the same distance from the impact.
  function interval(x,z,out={}){
    let min=Infinity,max=-Infinity,maxTri=Infinity,topPiece=null
    const p=position.array
    for(let pi=0;pi<parts.length;pi++){
      const part=parts[pi],root=part.root
      if(root<0)continue
      if(part.dirty){refitPart(part);part.dirty=false}
      const rb=root*4
      if(!(x>=nodeBounds[rb]&&x<=nodeBounds[rb+1]&&z>=nodeBounds[rb+2]&&z<=nodeBounds[rb+3]))continue
      const key=part.piece.key
      let sp=0
      stack[sp++]=root
      while(sp>0){
        const n=stack[--sp],left=nodeLeft[n]
        if(left<0){
          const start=~left,end=start+nodeRight[n]
          for(let s=start;s<end;s++){
            const tri=triOrder[s],k=tri*3
            const i=idx[k]*3,j=idx[k+1]*3,l=idx[k+2]*3
            const x0=p[i],z0=p[i+2],x1=p[j],z1=p[j+2],x2=p[l],z2=p[l+2]
            if(x<Math.min(x0,x1,x2)||x>Math.max(x0,x1,x2)||
               z<Math.min(z0,z1,z2)||z>Math.max(z0,z1,z2))continue
            const a=x1-x0,b=z1-z0,c=x2-x0,d=z2-z0
            const det=a*d-b*c
            if(Math.abs(det)<1e-14)continue
            const u=((x-x0)*d-(z-z0)*c)/det,v=(a*(z-z0)-b*(x-x0))/det
            if(u<-1e-6||v<-1e-6||u+v>1.000001)continue
            const y=p[i+1]*(1-u-v)+p[j+1]*u+p[l+1]*v
            if(y<min)min=y
            if(y>max||(y===max&&tri<maxTri)){max=y;maxTri=tri;topPiece=key}
          }
        }else{
          const right=nodeRight[n],lb=left*4,rrb=right*4
          if(x>=nodeBounds[lb]&&x<=nodeBounds[lb+1]&&z>=nodeBounds[lb+2]&&z<=nodeBounds[lb+3])stack[sp++]=left
          if(x>=nodeBounds[rrb]&&x<=nodeBounds[rrb+1]&&z>=nodeBounds[rrb+2]&&z<=nodeBounds[rrb+3])stack[sp++]=right
        }
      }
    }
    out.covered=min<=max;out.bottom=min;out.top=max;out.piece=topPiece
    return out
  }
  return {mesh,update,interval,dispose:()=>geo.dispose()}
}
