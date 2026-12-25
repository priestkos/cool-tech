import { Box3, Vector3, Matrix3, DataUtils } from 'three'

// Rasterise the actual submerged meshes in world XZ. The coarse survey
// already has an RGBA16F texture. GBA can hold a second, local survey at
// centimetre scale without an extra texture or a second scene render.
// R = terrain at the large scale, G = solid height, BA = surface normal XZ.
export function surveySolids(meshes, data, size, box) {
  const bounds = new Box3(), pos = new Vector3(), norm = new Vector3()
  if (data.length !== 4*size*size) throw RangeError('Survey size')
  for (const mesh of meshes) {
    if (!mesh?.geometry?.attributes?.position || !mesh.geometry.attributes.normal) throw TypeError('Expected meshes with positions and normals')
    mesh.updateWorldMatrix(true,false)
    bounds.expandByObject(mesh)
  }
  for(let i=0;i<data.length;i+=4){
    data[i+1]=DataUtils.toHalfFloat(-65504)
    data[i+2]=data[i+3]=0
  }
  if(bounds.isEmpty()) { box.set(0,0,0,0); return }
  bounds.expandByScalar(.04)
  box.set(bounds.min.x,bounds.min.z,1/(bounds.max.x-bounds.min.x),1/(bounds.max.z-bounds.min.z))
  const zbuffer = new Float32Array(size*size).fill(-Infinity)
  const normalMatrix = new Matrix3()
  for (const mesh of meshes) {
    const {index,attributes:{position,normal}} = mesh.geometry
    normalMatrix.getNormalMatrix(mesh.matrixWorld)
    const v=new Float32Array(position.count*5)
    for(let i=0;i<position.count;i++){
      pos.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
      norm.fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize()
      const a=i*5
      v[a]=(pos.x-box.x)*box.z*size-.5;v[a+1]=(pos.z-box.y)*box.w*size-.5
      v[a+2]=pos.y;v[a+3]=norm.x;v[a+4]=norm.z
    }
    const at=i=>5*(index?index.getX(i):i)
    for (let t=0;t<(index?.count??position.count);t+=3){
      const a=at(t),b=at(t+1),c=at(t+2)
      const x0=v[a],y0=v[a+1],x1=v[b],y1=v[b+1],x2=v[c],y2=v[c+1]
      const det=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
      if(Math.abs(det)<1e-8)continue
      const xlo=Math.max(0,Math.ceil(Math.min(x0,x1,x2))), xhi=Math.min(size-1,Math.floor(Math.max(x0,x1,x2)))
      const ylo=Math.max(0,Math.ceil(Math.min(y0,y1,y2))), yhi=Math.min(size-1,Math.floor(Math.max(y0,y1,y2)))
      for(let y=ylo;y<=yhi;y++) for(let x=xlo;x<=xhi;x++){
        const w1=((x-x0)*(y2-y0)-(y-y0)*(x2-x0))/det
        const w2=((y-y0)*(x1-x0)-(x-x0)*(y1-y0))/det, w0=1-w1-w2
        if(Math.min(w0,w1,w2)<-1e-6)continue
        const level=w0*v[a+2]+w1*v[b+2]+w2*v[c+2], k=y*size+x
        if(level<=zbuffer[k])continue
        zbuffer[k]=level
        data[k*4+1]=DataUtils.toHalfFloat(level)
        data[k*4+2]=DataUtils.toHalfFloat(w0*v[a+3]+w1*v[b+3]+w2*v[c+3])
        data[k*4+3]=DataUtils.toHalfFloat(w0*v[a+4]+w1*v[b+4]+w2*v[c+4])
      }
    }
  }
}
