import {
  BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, Frustum, Group, Vector3, InstancedMesh,
  LinearFilter, LinearMipmapLinearFilter, Matrix4, MeshBasicMaterial
} from 'three'
import { meadowPack, readBeds } from '../lagoon/bed.js'

// The cove looks down through a few hand spans of water. Instead of
// drawing the full thalli, cache a low turf on the existing sand and
// let only the taller plants break its silhouette. The wave solver
// refracts both surfaces together.
function turfMap(){
  const size=512, span=16, k=size/span, pixels=new Uint8Array(size*size*4)
  const tint=[2.4,2.2,2.4]
  for(let j=0,i=0;j<size;j++)for(let a=0;a<size;a++,i+=4){
    const x=(a+.5)/k-8,z=(j+.5)/k-12
    const sand=Math.max(0,Math.min(1,(-z-.45)/2.3,(12+z)/2,(6.4-Math.abs(x))*.8))
    const roll=.054*Math.cos(23*z+6*x+2.7*Math.sin(2.1*x+1.6*z))
    const glow=sand*(.93+roll+.087*Math.cos(z*4.6-x*1.9))
    pixels[i]=255*(.93+.36*glow)/tint[0]
    pixels[i+1]=255*(.93+.69*glow)/tint[1]
    pixels[i+2]=255*(.93+.91*glow)/tint[2]
    pixels[i+3]=255
  }
  function stamp(x,z,radius,albedo,phase){
    const u=(x+8)*k-.5,v=(z+12)*k-.5,r=k*radius
    const a=Math.cos(phase), b=Math.sin(phase)
    for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(v+r,size-1);j++)for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(u+r,size-1);i++){
      const dx=(i-u)/r,dz=(j-v)/r
      const sx=dx*a-dz*b,sz=dz*a+dx*b
      const d=(sx*sx+1.28*sz*sz)*(1+.17*Math.sin(12*sx+4*sz)*Math.cos(6*sz))
      if(d>=1)continue
      const alpha=.87*(1-d*d)*Math.min(1,r*.124), index=(j*size+i)*4
      // Patches share low irregular ridges. Shade their ruffled upper edges.
      const ridge=.5+.5*Math.sin(i*1.41+j*.87+1.5*Math.cos(.83*j-.95*i))
      const crease=.5+.5*Math.cos(i*.79-j*1.91+1.9*Math.sin(.82*i+j*.27))
      const bump=.5+.5*Math.sin(i*2.7+.3*Math.cos(.35*j)+Math.sin(2.7*j))
      const exposure=.18+.86*ridge*crease+.31*bump
      const lift=(1-d)*(.48+.45*exposure+.17*dx-.2*dz)
      const w=Math.min(1,1.19*alpha)
      const tone=.18+1.22*exposure+.77*lift
      for(let c=0;c<3;c++){
        const rgb=(.067+.083*exposure+.01*c+tone*albedo[c])*255/tint[c]
        pixels[index+c]+=w*(Math.min(255,rgb)-pixels[index+c])
      }
    }
  }
  const map=filteredMap(pixels,size)
  // The host's sand UVs repeat every 55 cm. Recover metres without
  // changing that mesh, its normals or the wave and spray receivers.
  map.repeat.setScalar(.55/span)
  map.offset.set(.5,.75)
  return {stamp,map,tint}
}

function filteredMap(data,size){
  const map=new DataTexture(data,size,size)
  map.generateMipmaps=true
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

// A single cutout gives the two branching stands round lobes at shore
// distance. U spans a branch and V follows it from holdfast to crown.
function tipMap(){
  const n=64, data=new Uint8Array(n*n*4)
  // Smooth union of the parent stem with a pair of budding tips.
  for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
    const u=(2*x+1)/n-1,t=(y+.5)/n
    const cap=Math.max(0,(t-.67)/.33)
    const spread=.49*cap**.76
    const wobble=.07*Math.sin(16*t-.18)+.035*Math.sin(35*t+u)
    const d=u+wobble
    const right=d>0
    const r=(.785-.421*Math.min(1,cap*1.67))*(1+.057*Math.sin(42*t+2*u))
    const h=Math.max(0,(t-(right?.858:.807))/.11)
    const e=(Math.abs(d)-spread)/r
    const z=e*e+h*h
    const tip=Math.max(0,Math.min(1,(t-(right?.773:.717))/.127))
    const side=Math.sqrt(Math.max(0,1-z))
    const grain=.091*Math.sin(11*u+3*Math.sin(21*t+.3))*Math.cos(73*t+.3*u)
    const light=Math.max(0,.27+1.06*side+.16*(right?e:-e)+.37*h)*(.95+grain)
    data[k]=Math.min(255,151*(light+.23*tip))
    data[k+1]=Math.min(255,146*(light+2.4*tip))
    data[k+2]=Math.min(255,163*(light+.71*tip))
    data[k+3]=255*Math.max(0,Math.min(1,2.4-1.96*z))
  }
  return filteredMap(data,n)
}

// The shore sees a cushion from above. Bake the smaller lobes, pores
// and shaded lips once for the whole bed.
function cushionMap(){
  const n=96, data=new Uint8Array(n*n*4)
  // Location in the skin, lobe radius and size of the opening.
  const lobes=[[0,0,.226,.25],[-.26,.15,.216,.145],[.302,.083,.237,0],
    [.16,-.234,.163,.22],[-.202,-.221,.218,.137],[-.085,.254,.138,0],
    [.137,.299,.183,.21],[-.301,.452,.247,.16],[.475,-.265,.253,.137],
    [-.478,-.108,.182,0],[.362,.416,.176,0],[-.399,-.458,.236,.192],
    [.014,-.482,.24,.125],[-.586,.285,.279,.205],[.593,.139,.212,.226]]
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const u=(2*i+1)/n-1,v=(2*j+1)/n-1
    const x=u+.045*Math.sin(5*v+3*u), y=v+.034*Math.sin(8*u-2*v)
    let shine=0,lip=0,fleck=0
    for(const [a,b,r,vent] of lobes){
      const dx=(x-a)/r,dy=(y-b)/r
      const t=dx*dx+dy*dy
      if(t>1.3)continue
      const lobe=Math.max(0,1.24-t)*(.66+.26*dx-.4*dy)
      shine=Math.max(shine,lobe)
      if(!vent)continue
      const d=Math.hypot(dx-.11,dy+.09)/vent
      lip+=Math.max(0,1-Math.abs(d-1.11)*1.48)*(1.18+dy-dx)-1.81*Math.max(0,1-d)
      fleck+=Math.max(0,1.08-Math.abs(d-1.1)*.84)
    }
    const lattice=Math.cos(47*x-2*Math.sin(28*y))*Math.cos(44*y+2.7*Math.sin(28*x))
    const grain=.075*Math.cos(212*i+355*j)+.061*Math.sin(53*i-64*j)
    const tone=.334+.94*shine+grain-.56*Math.max(0,lattice-.44)+.116*Math.sin(26*x+11*y)*Math.cos(22*y-2.1*x)
    data[k]=Math.max(0,Math.min(255,209*tone+86*lip))
    data[k+1]=Math.max(0,Math.min(255,179*tone+114*lip+66*fleck))
    data[k+2]=Math.max(0,Math.min(255,188*tone+95*lip+19*fleck))
    data[k+3]=255
  }
  return filteredMap(data,n)
}

// Break the broad shelf into low banks and sandy runnels. Warp the
// coordinates first so each cut tapers and bends around the colonies.
function shelf(x,z){
  const u=x+.26*Math.sin(2.6*z+.51*x)+.074*Math.cos(4.2*x-4.1*z)
  const v=z+.31*Math.cos(1.71*x-.68*z)+.113*Math.cos(5.2*z+.97*x)
  const ridge=Math.sin(3.48*u+1.36*v)+.99*Math.cos(4.85*v-.71*u)+.48*Math.sin(3.11*(u+v)-.82)
  const opening=.24*Math.sin(x*1.23-z*1.97)+.23*Math.sin(5.5*x-3.1*z+.6)
  return Math.max(0,Math.min(1,(ridge+.832+opening)*1.57))
}

export { meadowPack }

// The close meshes keep the same three draws. Compact the instance
// streams only when the view changes appreciably. A generous border
// covers refraction at the edge and the drift between camera updates.
function coastalView(group,stats){
  const sources=group.children.filter(mesh=>mesh.count).map(mesh=>({
    mesh,poses:mesh.instanceMatrix.array.slice(0,mesh.count*16),
    colors:mesh.instanceColor.array.slice(0,mesh.count*3)
  }))
  const frustum=new Frustum(),clip=new Matrix4()
  const eye=new Vector3(Infinity,0,0),look=new Vector3(),last=new Vector3()
  let aspect,field
  return camera=>{
    camera.getWorldDirection(look)
    if(camera.aspect===aspect&&camera.fov===field&&eye.distanceToSquared(camera.position)<.09**2&&look.dot(last)>.9998)return
    aspect=camera.aspect;field=camera.fov
    eye.copy(camera.position);last.copy(look)
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth)
    stats.triangles=stats.draws=0
    for(const {mesh,poses,colors} of sources){
      const matrix=mesh.instanceMatrix,tint=mesh.instanceColor
      let count=0
      plant: for(let k=0;k<poses.length;k+=16){
        const x=poses[k+12],y=poses[k+13],z=poses[k+14]
        for(const {normal:n,constant} of frustum.planes){
          if(n.x*x+n.y*y+n.z*z+constant< -1.16)continue plant
        }
        for(let i=0;i<16;i++)matrix.array[16*count+i]=poses[k+i]
        for(let i=0;i<3;i++)tint.array[3*count+i]=colors[3*k/16+i]
        count++
      }
      mesh.count=count
      mesh.visible=count>0
      if(count){
        matrix.needsUpdate=tint.needsUpdate=true
        stats.triangles+=count*mesh.geometry.index.count/3
        stats.draws++
      }
    }
  }
}

export function createShallows(packed,beach,ground,ultra=false){
  const group=new Group(), bare=ground.material
  group.name='Reef lagoon'
  group.visible=false
  const {stamp,map,tint}=turfMap()
  const floor=bare.clone()
  floor.map=map
  floor.color.setRGB(...tint)
  // This submerged shelf is pale sand between the darker holdfasts.
  const colorAt=ground.geometry.attributes.color, pts=ground.geometry.attributes.position
  const original=colorAt.array, coast=original.slice()
  for(let i=0;i<pts.count;i++){
    const x=pts.getX(i),z=pts.getZ(i),depth=beach.level-pts.getY(i)
    if(depth<.09||z< -16||Math.abs(x)>9)continue
    const weight=Math.min(1,(depth-.09)/.14,(16+z)*.19,(9-Math.abs(x))*.36)
    const v=.82+.17*Math.sin(z*1.6+x*.74)+.05*Math.cos(4*x-1.6*z)
    const k=3*i
    coast[k]+=weight*(.689*v-coast[k])
    coast[k+1]+=weight*(.817*v-coast[k+1])
    coast[k+2]+=weight*(.72*v-coast[k+2])
  }
  const skin=cushionMap()
  const pad=new MeshBasicMaterial({side:DoubleSide,vertexColors:true,map:skin})
  const tips=tipMap()
  const forked=new MeshBasicMaterial({side:DoubleSide,vertexColors:true,map:tips,alphaTest:.39})
  const sprig=new MeshBasicMaterial({side:DoubleSide,vertexColors:true})
  const pose=new Matrix4(), color=new Color(),stats={count:0,triangles:0,draws:0}
  const sample={}
  const depthAt=(x,z)=>beach.level-beach.surface(x,z,sample).y
  const beds=readBeds(packed,BufferGeometry,{standsOnly:!ultra,depthAt})
  for(const {height,capacity,levels,roots,form} of beds){
    const [geometry]=levels
    for(const unused of levels.slice(1))unused.dispose()
    if(!capacity){geometry.dispose();continue}
    const {position:p,color:c,normal:n}=geometry.attributes
    const cushion=form==='cushionSponge'
    if(cushion&&ultra){
      // The full colony already has lobes. Keep the fine pores on top
      // by projecting the same mat onto its actual footprint.
      geometry.computeBoundingBox()
      const {min,max}=geometry.boundingBox, uv=new Float32Array(p.count*2)
      for(let j=0;j<p.count;j++){
        uv[2*j]=(p.getX(j)-min.x)/(max.x-min.x)
        uv[2*j+1]=(p.getZ(j)-min.z)/(max.z-min.z)
      }
      geometry.setAttribute('uv',new BufferAttribute(uv,2))
    }
    const masked=!cushion&&geometry.hasAttribute('uv')
    const mesh=new InstancedMesh(geometry,cushion?pad:masked?forked:sprig,capacity)
    mesh.name=geometry.name
    let amount=0
    const tone=new Color(0,0,0)
    for(let j=0;j<p.count;j++){
      const h=Math.min(1,Math.max(0,p.getY(j)/height))
      if(cushion){
        const light=(.236+1.31*h)*(.76+.42*n.getY(j)+.33*n.getX(j))
        color.setRGB(light,light*(.69+.45*h),light*(1.28-.28*h))
      }else{
        color.fromBufferAttribute(c,j)
        tone.r+=color.r*h; tone.g+=color.g*h; tone.b+=color.b*h
        amount+=h
        color.multiplyScalar((.37+.92*h)*(.93+.19*Math.abs(n.getY(j))+.23*n.getX(j)))
        if(masked)color.multiplyScalar(1.7)
      }
      c.setXYZ(j,color.r,color.g,color.b)
    }
    const pigment=tone.multiplyScalar(1/Math.max(.1,amount)).toArray()
    let count=0
    roots((x,z,base,angle,vigor,_exposure,depth,source)=>{
      if(z>-.89||z< -10)return
      const y=beach.level-depth
      if(depth<.174||beach.stones.some(s=>(s.x-x)**2+(s.z-z)**2<(s.r+.074)**2))return
      const margin=Math.min(1,(depth-.164)/.129,(z+10)/1.4)
      const width=base*margin*.92*shelf(x,z)
      if(width<.29)return
      const swell=cushion?.943+.301*Math.cos(3*angle-x):.91
      const rise=Math.min(swell*width,(depth-.144)/(1.25*height))
      if(cushion){
        // Inherit the colony hue even if a sponge occupies an algal site.
        const warm=.5+.27*Math.cos(1.13*x+2.42*z)+.145*Math.sin(5.1*x+.49*z)+.085*Math.sin(3*angle)
        if(source==='coralWeed'){
          color.setRGB(.253+.39*warm,.031+.046*warm,.389-.174*warm)
        }else if(source==='antlerAlga'){
          color.setRGB(1.14+.41*warm,.042+.107*warm,.239-.181*warm)
        }else if(source==='cushionSponge'){
          color.setRGB(1.36,.134+.286*warm,.04)
        }else{
          color.setRGB(.209+.27*warm,.046+.032*warm,.298-.105*warm)
        }
        color.multiplyScalar((.384+.88*vigor)*(.963+.211*Math.cos(angle)))
        tone.copy(color).multiplyScalar(.52).toArray(pigment)
        stamp(x+.024*width,z-.023*width,.223*width,pigment,angle)
      }else stamp(x+.026*width,z-.025*width,.205*width,pigment,angle)
      if(width<.64)return
      pose.makeRotationY(-angle)
      // The tip mask trims the edges. Compensate in plan view only.
      const spread=width*(cushion?.971+.203*Math.cos(3*z+angle):masked?1.19:1)
      pose.scale({x:spread,y:rise,z:cushion?spread*(.99+.26*Math.sin(x+angle)):spread})
      pose.setPosition(x,y-.009*rise,z)
      mesh.setMatrixAt(count,pose)
      if(!cushion){
        const hot=.5+.3*Math.cos(.83*x+2.42*z)+.2*Math.sin(5.1*x+.49*z)
        const light=(.51+.57*vigor)*(.95+.22*Math.sin(angle))
        color.setRGB((1.31+1.01*hot)*light,(.83+.44*hot)*light,(1.46-hot)*light)
      }
      mesh.setColorAt(count,color)
      count++
    })
    mesh.count=count
    mesh.visible=count>0
    if(count){
      mesh.computeBoundingSphere()
      stats.count+=count
      stats.triangles+=count*geometry.index.count/3
      stats.draws++
    }
    group.add(mesh)
  }
  function show(visible){
    if(group.visible===visible)return
    colorAt.array=visible?coast:original
    colorAt.needsUpdate=true
    group.visible=visible
    ground.material=visible?floor:bare
  }
  let disposed=false
  function dispose(){
    if(disposed)return
    disposed=true
    show(false)
    group.removeFromParent()
    for(const mesh of group.children){mesh.dispose();mesh.geometry.dispose()}
    group.clear()
    map.dispose();floor.dispose();sprig.dispose()
    tips.dispose();forked.dispose()
    skin.dispose();pad.dispose()
  }
  return {group,show,stats,dispose,update:ultra?coastalView(group,stats):null}
}
