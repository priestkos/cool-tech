import {
  BufferAttribute, DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, DynamicDrawUsage, Frustum, Group, Matrix4, InstancedBufferGeometry,
  InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, Vector3
} from 'three'
import { readBeds, readCorals } from './bed.js'
export { meadowPack } from './bed.js'

// A soft footprint on the actual sand mesh anchors the blades without
// a shadow pass. Search monotonic grid axes once per clump, never per frame.
function contactShade(ground) {
  const p = ground.attributes.position, n = Math.sqrt(p.count)
  const rgb = new Uint8Array(3 * p.count).fill(255)
  const row = Float32Array.from({ length:n }, (_, i) => p.getZ(i*n))
  const col = Float32Array.from({ length:n }, (_, i) => p.getX(i))
  function first(axis, x) {
    let a = 0, b = n
    while (a < b) {
      const m = (a + b) >>> 1
      if (axis[m] < x) a = m + 1
      else b = m
    }
    return a
  }
  function shade(x,z,r) {
    const start = first(col,x-r)
    for (let j=first(row,z-r); j<n && row[j]<z+r; j++) for (let i=start; i<n && col[i]<x+r; i++) {
      const d = ((col[i]-x)**2+(row[j]-z)**2)/(r*r)
      if (d>=1) continue
      const k = 3*(j*n+i), a = (1-d)**2
      rgb[k]   = Math.max(43, rgb[k]   * (1-.74*a))
      rgb[k+1] = Math.max(58, rgb[k+1] * (1-.66*a))
      rgb[k+2] = Math.max(62, rgb[k+2] * (1-.59*a))
    }
  }
  return {rgb, shade}
}

// Bake two soft footprints from the planted geometry once. The overhead
// component anchors bodies, the offset one follows the refracted sun. Only
// a single mipmapped channel is needed when drawing the sand.
function footprints(beds,floor,sun) {
  const size=1024, step=size/16
  const shade=new Uint8Array(size*size), touch=new Uint8Array(shade.length)
  function stamp(map,x,z,r,strength){
    const u=(x+8)*step-.5, v=(z+12)*step-.5
    if(u<5||u>=size-5||v<5||v>=size-5)return
    for(let i=Math.ceil(v-r);i<=v+r;i++)for(let j=Math.ceil(u-r);j<=u+r;j++){
      const d=((i-v)**2+(j-u)**2)/(r*r)
      if(d<1){
        const index=i*size+j
        map[index]=Math.max(map[index],strength*(1-d))
      }
    }
  }
  for(const {pages,rows,size:count,slopes,rigid} of beds){
    const p=pages[0].geometry.attributes.position
    for(let i=0;i<8*count;i+=8){
      const scale=rows[i+3], c=rows[i+4]*scale, s=rows[i+5]*scale
      const sx=slopes[i/4],sz=slopes[i/4+1]
      const slope=Math.max(.4,sun[1]-sx*sun[0]-sz*sun[2])
      for(let j=0;j<p.count;j++){
        const dx=c*p.getX(j)-s*p.getZ(j),dz=s*p.getX(j)+c*p.getZ(j)
        const x=rows[i]+dx,z=rows[i+2]+dz
        const h=Math.max(0,scale*p.getY(j)-(rigid?0:sx*dx+sz*dz))
        if(h<.27)stamp(touch,x,z,1.8+h*6,151/(1+10*h))
        stamp(shade,x-h*sun[0]/slope,z-h*sun[2]/slope,1.45+Math.min(2.5,h*6),rigid?109:87/(1+2*h))
      }
    }
  }
  // Soften the penumbra over two texels, leaving the points of contact crisp.
  const pixels=new Uint8Array(shade.length).fill(255)
  for(let i=2*size;i<pixels.length-2*size;i++){
    const a=shade[i]+shade[i-1]+shade[i+1]+shade[i-size]+shade[i+size]
    const b=shade[i-2]+shade[i+2]+shade[i-2*size]+shade[i+2*size]
    pixels[i]=(255-touch[i])*(1-(a*2+b)/(14*255))
  }
  const pos=floor.attributes.position,uv=new Float32Array(pos.count*2)
  for(let i=0;i<pos.count;i++){
    uv[i*2]=(pos.getX(i)+8)/16
    uv[i*2+1]=(pos.getZ(i)+12)/16
  }
  floor.setAttribute('uv',new BufferAttribute(uv,2))
  const map=new DataTexture(pixels,size,size,RedFormat)
  map.generateMipmaps=true
  map.minFilter=LinearMipmapLinearFilter
  map.magFilter=LinearFilter
  map.needsUpdate=true
  return map
}

// Splat the actual middle-detail vertices into an overhead colour survey.
// It fills the narrow strip where refraction looks outside the camera.
// Compositing over a plane costs one texture fetch and no extra scene pass.
function survey(beds) {
  const size=512, span=16, k=size/span, minX=-8, minZ=-12
  const pixels=new Uint8Array(size*size*4)
  for(const {pages,rows,size:count,height} of beds){
    const {position:p,color}=pages[1].geometry.attributes
    for(let i=0;i<8*count;i+=8){
      const x=(rows[i]-minX)*k-.5, z=(rows[i+2]-minZ)*k-.5
      const c=rows[i+4]*rows[i+3]*k, s=rows[i+5]*rows[i+3]*k
      for(let j=0;j<p.count;j++){
        const f=Math.min(1,p.getY(j)/height)
        if(f<.08)continue
        const u=x+c*p.getX(j)-s*p.getZ(j), v=z+s*p.getX(j)+c*p.getZ(j)
        const light=rows[i+6]*(.15+.81*f)
        const r=light*color.getX(j), g=light*color.getY(j), b=light*color.getZ(j)
        for(let y=Math.floor(v);y<=v+1;y++)for(let a=Math.floor(u);a<=u+1;a++){
          if(a<0||y<0||a>=size||y>=size)continue
          const at=4*(y*size+a), opacity=(1-Math.abs(a-u))*(1-Math.abs(y-v))*.87
          const remain=1-opacity
          pixels[at]=Math.min(255,pixels[at]*remain+255*r*opacity)
          pixels[at+1]=Math.min(255,pixels[at+1]*remain+255*g*opacity)
          pixels[at+2]=Math.min(255,pixels[at+2]*remain+255*b*opacity)
          pixels[at+3]=pixels[at+3]*remain+255*opacity
        }
      }
    }
  }
  const map=new DataTexture(pixels,size,size)
  map.minFilter=map.magFilter=LinearFilter
  map.needsUpdate=true
  return {map, minX,minZ,maxX:minX+span,maxZ:minZ+span,height:.94,shafts:.88}
}

function page(geometry,material,count,height,garden,rigid) {
  const stride = garden ? 14 : 12
  const data = new InstancedInterleavedBuffer(new Float32Array(count*stride),stride)
  data.setUsage(DynamicDrawUsage)
  const p = geometry.attributes.position, uv = new Float32Array(p.count*2)
  for (let i=0; i<p.count; i++) {
    const f=Math.min(1,Math.max(0,p.getY(i)/height))
    uv[2*i]=garden&&rigid?.22+.78*f:f
    // Carry a rigid body along the bed. The upper parts of a flexible
    // colony release from the slope so their current still points up.
    if(garden)uv[2*i+1]=rigid?1:Math.max(0,1-f*f*3)
  }
  if(garden)geometry.setAttribute('lagoonSlope',new InterleavedBufferAttribute(data,2,12))
  geometry.setAttribute('uv',new BufferAttribute(uv,2))
  geometry.setAttribute('lagoonRoot',new InterleavedBufferAttribute(data,4,0))
  geometry.setAttribute('lagoonHabit',new InterleavedBufferAttribute(data,4,4))
  geometry.setAttribute('lagoonRange',new InterleavedBufferAttribute(data,4,8))
  geometry.instanceCount=0
  const mesh = new Mesh(geometry,material)
  mesh.frustumCulled=false
  return {mesh,geometry,data}
}

export function createMeadow(packed,site,floor,material,sand,{bare=floor.material,reef=false,garden=false}={}) {
  const beds=[], group=new Group()
  group.name=garden?'Coral garden':reef?'Reef garden':'Lagoon meadow'
  group.visible=false
  const { rgb,shade }=contactShade(floor.geometry)
  // One colour buffer stays bound to the receiver across all layouts.
  // Additional footprints are CPU-only until the user changes beds.
  const floorColor=floor.geometry.attributes.color??new BufferAttribute(new Uint8Array(rgb.length),3,true)
  let count=0
  const depthAt=(x,z)=>-site.height(x,z), normal=new Vector3()
  for(const {capacity,height,flex,levels,roots} of readBeds(packed,InstancedBufferGeometry,{depthAt})){
    const pages=levels.map(geometry=>{
      const batch=page(geometry,material,capacity,height,garden,flex===0)
      batch.mesh.name=geometry.name
      group.add(batch.mesh)
      return batch
    })
    const rows=new Float32Array(capacity*8)
    const slopes=garden?new Float32Array(capacity*2):null
    let size=0
    roots((x,z,base,angle,vigor,exposure,depth)=>{
      const y=-depth
      // The seaward lip of the shoal is scoured bare. Take one extra
      // depth sample here, at planting time, to taper the reef into it.
      const shelter=reef?Math.max(0,Math.min(1,(site.height(x+.53,z-.24)-y+.23)/.33)):1
      let room=1.25*height
      if(garden){
        site.normal(x,z,normal)
        const sx=-normal.x/normal.y,sz=-normal.z/normal.y
        slopes[2*size]=sx
        slopes[2*size+1]=sz
        room+=.235*Math.hypot(sx,sz)
      }
      const scale=shelter*Math.min(base,(-y-.195)/room)
      if (scale<.24 || site.stones.some(s=>(s.x-x)**2+(s.z-z)**2<(Math.max(s.size[0],s.size[2])+(garden?.146:.084)*scale)**2)) return
      rows.set([x,y-(garden?.003:.013)*scale,z,scale,Math.cos(angle),Math.sin(angle),(.55+.84*vigor)*(.927+.18*Math.cos(angle)),1.21*flex*exposure],size*8)
      shade(x+.066*scale,z-.037*scale,scale*(.125+.441*height))
      shade(x,z,scale*(garden?.172:.098))
      // Low shells touch the sand on both sides of their centre.
      if(garden&&flex===0&&height<.11){
        const dx=.108*scale*Math.cos(angle),dz=.108*scale*Math.sin(angle)
        shade(x+dx,z+dz,scale*.124)
        shade(x-dx,z-dz,scale*.124)
      }
      size++
    })
    count+=size
    beds.push({pages,rows,size,height,slopes,rigid:flex===0})
  }
  if(!floor.geometry.attributes.color){
    floorColor.array.set(rgb)
    floor.geometry.setAttribute('color', floorColor)
  }

  const cover=survey(beds)
  const eye=new Vector3(Infinity,0,0), look=new Vector3(), last=new Vector3()
  const clip=new Matrix4(), frustum=new Frustum()
  const stats={count,draws:0,triangles:0}
  const detail=garden?2.16:reef?1.31:1.52, middle=garden?4.18:reef?3.12:3.59
  let lens=0,aspect=0,quality=1,skin,occlusion,litSand
  function setQuality(level){
    if(quality===level)return
    quality=level
    lens=0
  }
  function addCorals(data,materialFor,sun,sandFor){
    if(skin||!garden||!beds.length)return
    const {shapes,map}=readCorals(data,InstancedBufferGeometry,beds.length)
    const close=materialFor(map)
    skin=map
    if(sandFor){
      occlusion=footprints(beds,floor.geometry,sun)
      litSand=sandFor(occlusion)
    }
    for(const {i,geometry} of shapes){
      const bed=beds[i]
      const batch=page(geometry,close,bed.size,bed.height,true,bed.rigid)
      batch.mesh.name=geometry.name
      bed.pages.push(batch)
      group.add(batch.mesh)
    }
    lens=0
  }
  function update(camera,visible) {
    if(visible&&!group.visible){
      floorColor.array.set(rgb)
      floorColor.needsUpdate=true
    }
    group.visible=visible
    floor.material=visible?(quality===2&&litSand?litSand:sand):bare
    if (!visible) return
    camera.updateMatrixWorld()
    camera.getWorldDirection(look)
    // The drift shot fits the margin. With a stationary eye only the
    // vertex shader runs, even as the blades follow the current.
    if (eye.distanceToSquared(camera.position)<.135**2 && look.dot(last)>.999 &&
        lens===camera.fov && aspect===camera.aspect) return
    eye.copy(camera.position); last.copy(look)
    lens=camera.fov; aspect=camera.aspect
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
    const nearRange=detail*(quality===2?1.56:quality?1:.72)
    const midRange=middle*(quality===2?1.33:quality?1:.8)
    stats.draws=stats.triangles=0
    for (const {pages,rows,size,height,slopes} of beds) {
      for (const p of pages) p.geometry.instanceCount=0
      plant: for (let k=0; k<size*8; k+=8) {
        const x=rows[k], z=rows[k+2], h=rows[k+3]*height, y=rows[k+1]+.5*h
        const reach=.65+h
        for (const {normal:n,constant} of frustum.planes) {
          if (n.x*x+n.y*y+n.z*z+constant < -reach) continue plant
        }
        const d=(eye.x-x)**2+(eye.y-rows[k+1])**2+(eye.z-z)**2
        if (d>12**2) continue
        // Stagger the hand-off by root and overlap by at least the
        // distance the eye may travel between two culling updates.
        const near=nearRange+.17*rows[k+4], mid=midRange+.36*rows[k+5]
        // The extra pass uses exactly the same root, tilt and sway. The
        // existing fade windows shrink the two silhouettes across the seam.
        const macro=quality===2&&pages[3]?2.1+.19*rows[k+5]:-1
        for(let tier=macro>0?-1:0;tier<3;tier++){
          const start=tier<0?-1:tier===0?macro:tier===1?near:mid
          const end=tier<0?macro:tier===0?near:tier===1?mid:11.42
          if(d<Math.max(0,start-.42)**2||d>(end+.42)**2)continue
          const p=pages.at(tier), base=p.data.stride*p.geometry.instanceCount++, dst=p.data.array
          for(let m=0;m<8;m++)dst[base+m]=rows[k+m]
          dst[base+8]=start-.28; dst[base+9]=start+.28
          dst[base+10]=end-.28; dst[base+11]=end+.28
          if(slopes){
            dst[base+12]=slopes[k/4]
            dst[base+13]=slopes[k/4+1]
          }
        }
      }
      for (const p of pages) {
        const instances=p.geometry.instanceCount
        p.mesh.visible=instances>0
        if (!instances) continue
        p.data.clearUpdateRanges()
        p.data.addUpdateRange(0,instances*p.data.stride)
        p.data.needsUpdate=true
        stats.triangles+=p.geometry.index.count/3*instances
        stats.draws++
      }
    }
  }
  function dispose() {
    if (!beds.length) return
    group.removeFromParent()
    cover.map.dispose()
    skin?.dispose()
    occlusion?.dispose()
    if(group.visible)floor.material=bare
    for (const {pages} of beds) for(const {geometry} of pages) geometry.dispose()
    group.clear()
    beds.length=0
  }
  return {group,update,dispose,stats,cover,setQuality,addCorals}
}
