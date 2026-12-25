import {
  BackSide, DataTexture, FloatType, Vector4, ShaderMaterial, BufferAttribute, BufferGeometry, DepthTexture, DoubleSide, DynamicDrawUsage,
  Mesh, MeshBasicMaterial, LinearFilter, RenderTarget, Scene, HalfFloatType, UnsignedByteType
} from 'three'

import { gridVertex, gridFragment } from './profile.js'

// A regular parameter grid need not be regular in world space. u can follow
// an arbitrary bank and v may fold back over itself. The depth test resolves
// the leading face of a curl. Mesh data stays separate from the host scene.
export function createWaterSheet({columns, rows, sample, deform, profile, overturn=false}) {
  if (![columns,rows].every(n=>Number.isInteger(n) && n>=2 && n<=1024) ||
      typeof sample!=='function' || (deform != null && typeof deform !=='function'))
    throw new TypeError('Expected a 2D water grid and a sampler')
  const count=columns*rows, first=profile?.freeFrom
  if(first!=null&&(!Number.isInteger(first)||first<0||first>=rows-1||profile.type!==2))
    throw new RangeError('Invalid free sheet interval')
  const vertices=first==null?count:2*count
  const rest=new Float32Array(count*3), positions=new Float32Array(vertices*3)
  const colour=new Float32Array(vertices*3), air=new Float32Array(count)
  const Index=vertices>=65535 ? Uint32Array : Uint16Array
  const row=6*(columns-1),front=row*(rows-1)
  const faces=new Index(front+(first==null?0:front-row*first))
  const p={x:0,y:0,z:0,foam:0}
  for (let j=0,k=0,f=0;j<rows;j++) for(let i=0;i<columns;i++,k++){
    p.x=p.y=p.z=p.foam=0
    sample(i/(columns-1),j/(rows-1),p,k)
    if (!Number.isFinite(p.x+p.y+p.z+p.foam)) throw new RangeError('Invalid sheet point')
    rest[3*k]=p.x;rest[3*k+1]=p.y;rest[3*k+2]=p.z
    air[k]=p.foam
    if (i<columns-1 && j<rows-1) {
      faces[f++]=k;faces[f++]=k+columns;faces[f++]=k+1
      faces[f++]=k+columns;faces[f++]=k+columns+1;faces[f++]=k+1
    }
  }
  // Reuse the same signed coverage and displacement texture for the
  // returning face. Its vertex IDs are one grid ahead. No extra pass.
  if(first!=null){
    for(let i=first*row,j=front;i<front;i+=3){
      faces[j++]=count+faces[i];faces[j++]=count+faces[i+2];faces[j++]=count+faces[i+1]
    }
    positions.set(rest,3*count)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new BufferAttribute(positions,3).setUsage(DynamicDrawUsage))
  geo.setAttribute('color',new BufferAttribute(colour,3).setUsage(DynamicDrawUsage))
  geo.setIndex(new BufferAttribute(faces,1))
  let refs
  if (profile) {
    const data=new Float32Array(count*8)
    for (let k=0;k<count;k++) {
      const o=k*8
      data[o]=rest[k*3];data[o+1]=rest[k*3+1];data[o+2]=rest[k*3+2];data[o+3]=air[k]
      if(profile.write)profile.write(data,o+4,k)
      else { data[o+4]=1; data[o+5]=1 }
    }
    const map=new DataTexture(data,2*columns,rows,undefined,FloatType)
    map.needsUpdate=true
    refs={profileMap:{value:map},clockData:{value:new Vector4(0,columns,rows,profile.type)},shape:{value:new Vector4(...(profile.shape??[0,0,0,0]))}}
    if(first!=null)refs.shape.value.w=first
    geo.attributes.position.array.set(rest)
  }
  const mesh=new Mesh(geo,profile ? new ShaderMaterial({uniforms:refs,side:DoubleSide,
    vertexShader:gridVertex,fragmentShader:gridFragment,toneMapped:false}) :
    new MeshBasicMaterial({side:DoubleSide,vertexColors:true,toneMapped:false}))
  mesh.frustumCulled=false
  const scene=new Scene()
  scene.add(mesh)
  // Use the identical displacement and topology for the second boundary.
  // Both materials share one profile texture and one clock.
  const backScene=overturn?new Scene():null
  function rear(material) {
    material.side=BackSide
    const rear=new Mesh(geo,material)
    rear.frustumCulled=false
    backScene.add(rear)
  }
  if(overturn){
    if(!profile)throw new TypeError('An overturned sheet needs a parameter profile')
    const fragmentShader=`
      varying vec3 sheetView;
      void main(){
        vec3 n=cross(dFdx(sheetView),dFdy(sheetView));
        float incidence=abs(dot(n,sheetView))*inversesqrt(max(1.e-28,dot(n,n)*dot(sheetView,sheetView)));
        gl_FragColor=vec4(-sheetView.z,incidence,0.,-1.);
      }`
    rear(new ShaderMaterial({uniforms:refs,vertexShader:gridVertex,fragmentShader,toneMapped:false}))
  }
  let last, disposed=false, accelerated, original
  const warm=async(renderer,camera)=>{if(!disposed)await accelerated?.warm(renderer,camera)}
  function update(seconds,native,renderer,camera,hdr=true) {
    if (disposed) throw new Error('Sheet disposed')
    if (!Number.isFinite(seconds)) throw new RangeError('Invalid time')
    if (refs) {
      if(!accelerated&&profile.accelerate&&renderer&&
        (native||renderer.extensions?.has('EXT_color_buffer_float'))){
        accelerated=profile.accelerate(native)
        original=refs.profileMap.value
        refs.profileMap.value=accelerated.texture
        last=undefined
      }
      if (native && mesh.material.isShaderMaterial) {
        mesh.material.dispose()
        mesh.material=native.gridMaterial(refs)
        if(backScene){backScene.children[0].material.dispose();backScene.clear();rear(native.gridMaterial(refs,true))}
      }
      if(accelerated&&seconds!==last&&renderer){
        accelerated.update(renderer,camera,seconds)
        last=seconds
      }else if(!accelerated&&profile.advance && seconds!==last){
        const map=refs.profileMap.value
        profile.advance(map.image.data,seconds)
        map.needsUpdate=true
        last=seconds
      }
      // Centre signed metre labels near zero before half-float storage.
      // Byte-only captures retain the bounded label.
      refs.clockData.value.w=overturn&&hdr?3:profile.type
      refs.clockData.value.x=seconds
      return
    }
    if (last!==undefined && (!deform || seconds===last)) return
    for (let i=0,k=0;i<count;i++,k+=3) {
      p.x=rest[k];p.y=rest[k+1];p.z=rest[k+2];p.foam=air[i]
      if (deform) deform(p,seconds,i)
      positions[k]=p.x;positions[k+1]=p.y;positions[k+2]=p.z
      colour[k+2]=Math.min(1,Math.max(0,p.foam))
    }
    // Centred tangents on the displaced sheet. Octahedral world normals in
    // RG leave B for the crest's local entrained air fraction.
    const stride=columns*3
    for(let j=0,k=0;j<rows;j++) for(let i=0;i<columns;i++,k+=3) {
      const l=i ? k-3 : k, r=i+1<columns ? k+3 : k
      const a=j ? k-stride : k, b=j+1<rows ? k+stride : k
      const ux=positions[r]-positions[l], uy=positions[r+1]-positions[l+1], uz=positions[r+2]-positions[l+2]
      const vx=positions[b]-positions[a], vy=positions[b+1]-positions[a+1], vz=positions[b+2]-positions[a+2]
      let x=vy*uz-vz*uy, y=vz*ux-vx*uz, z=vx*uy-vy*ux
      const inv=1/Math.max(1e-14,Math.abs(x)+Math.abs(y)+Math.abs(z))
      x*=inv;z*=inv
      const ox=y<0 ? (1-Math.abs(z))*(x<0?-1:1) : x
      const oz=y<0 ? (1-Math.abs(x))*(z<0?-1:1) : z
      colour[k]=.5+.5*ox;colour[k+1]=.5+.5*oz
    }
    geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true
    last=seconds
  }
  // A control other than time has changed: evaluate the same moment again.
  return {scene,backScene,update,warm,geometry:geo,refresh(){last=undefined},dispose(){
    if (disposed) return
    disposed=true;geo.dispose();mesh.material.dispose();backScene?.children[0].material.dispose()
    if(accelerated){accelerated.dispose();original.dispose()}
    else refs?.profileMap.value.dispose()
  }}
}

export function sheetTarget(hdr=false) {
  const target=new RenderTarget(1,1,{depthTexture:new DepthTexture(1,1),
    type:hdr?HalfFloatType:UnsignedByteType,minFilter:LinearFilter,magFilter:LinearFilter,generateMipmaps:false})
  target.texture.name='WateryJS normals and aeration'
  return target
}
