import { BufferGeometry, Float32BufferAttribute, Matrix3, Matrix4, Mesh, Vector3 } from 'three'

// Merge only rigid opaque parts with identical surface ownership. Moving
// members, lights, glass and multi-material cuts keep their local frames.
export function batchRigid(kit, root, moving=[]) {
  const groups = new Map(), excluded = new Set(moving)
  function collect(part) {
    if (excluded.has(part)) return
    const m=part.material, g=part.geometry
    if (part.isMesh && !part.isInstancedMesh && m?.isMaterial && !m.transparent &&
        !m.vertexColors && g.attributes.normal && g.attributes.uv && !g.attributes.color) {
      if(!groups.has(m))groups.set(m,[])
      groups.get(m).push(part)
    }
    for(const child of part.children)collect(child)
  }
  collect(root)
  root.updateWorldMatrix(true,true)
  const fromRoot=new Matrix4().copy(root.matrixWorld).invert(), matrix=new Matrix4()
  const normalMatrix=new Matrix3(), v=new Vector3()
  for (const [material,parts] of groups) {
    if(parts.length<3)continue
    let size=0
    for(const part of parts)size+=part.geometry.attributes.position.count
    const pos=new Float32Array(3*size),normals=new Float32Array(3*size),uv=new Float32Array(2*size)
    const indices=[]
    let start=0
    for(const part of parts) {
      const g=part.geometry, p=g.attributes.position
      matrix.multiplyMatrices(fromRoot,part.matrixWorld)
      normalMatrix.getNormalMatrix(matrix)
      for(let i=0;i<p.count;i++) {
        v.fromBufferAttribute(p,i).applyMatrix4(matrix).toArray(pos,3*(start+i))
        v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(normalMatrix).toArray(normals,3*(start+i))
        uv[2*(start+i)]=g.attributes.uv.getX(i)
        uv[2*(start+i)+1]=g.attributes.uv.getY(i)
      }
      for(let i=0;i<(g.index?.count??p.count);i++)indices.push(start+(g.index?g.index.getX(i):i))
      start+=p.count
      part.removeFromParent()
    }
    const g=kit.own(new BufferGeometry())
    g.setAttribute('position',new Float32BufferAttribute(pos,3))
    g.setAttribute('normal',new Float32BufferAttribute(normals,3))
    g.setAttribute('uv',new Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    const combined=new Mesh(g,material)
    combined.name='FireyJS • '+parts.length+' rigid parts'
    root.add(combined)
  }
}
