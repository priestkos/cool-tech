import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {randomStream} from '../../src/ice/fracture.js'
import {stride} from './stride.js'

const V=(x,y,z)=>new T.Vector3(x,y,z)
function loft(rows,cols,fn) {
  const pos=[],uv=[],tri=[]
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const u=i/rows,v=j/cols
    const p=fn(u,v,i,j)
    pos.push(...p)
    uv.push(2*u,1.5*v)
    if(i&&j) {
      const k=i*(cols+1)+j
      tri.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  return geo
}
function cord(path,r,closed=false){
  return new T.TubeGeometry(new T.CatmullRomCurve3(path.map(a=>V(...a)),closed),Math.max(12,path.length*4),r,7,closed)
}
const spow=(x,p)=>Math.sign(x)*Math.abs(x)**p
const clamp=T.MathUtils.clamp
const TAU=Math.PI*2
const shape=[
  [-.069,.0001,.052],[-.064,.029,.123],[-.051,.045,.147],[-.025,.051,.172],[.008,.052,.186],
  [.037,.051,.176],[.056,.05,.144],[.074,.049,.119],[.089,.049,.106],[.105,.052,.097],
  [.132,.055,.086],[.15,.056,.08],[.17,.055,.076],[.19,.052,.073],[.206,.045,.069],
  [.219,.031,.061],[.225,.015,.05],[.226,.0001,.035]
]
function sample(x){
  x=clamp(x,-.069,.226)
  const k=clamp(shape.findIndex(a=>a[0]>=x),1,shape.length-1)
  const a=shape[k-1],b=shape[k],q=clamp((x-a[0])/(b[0]-a[0]),0,1)
  return [a[1]+(b[1]-a[1])*q,a[2]+(b[2]-a[2])*q]
}
function tread(x){return .011*Math.exp(-(((x-.037)/.041)**2))+.017*clamp((x-.174)/.055,0,1)**2}
function upper(x,theta,w=0){
  const [radius,h]=sample(x)
  const z=spow(Math.cos(theta),.74)
  const v=spow(Math.sin(theta),.84)
  const y=.023+tread(x)*.68
  const wrinkle=.0016*Math.sin(x*206+v*2.6)*Math.exp(-(((x-.117)/.024)**2))*(1-z*z)
  return [x,y+v*(h-y+w)+wrinkle,(radius+w)*z]
}
function at(x,z,lift=0){
  const [r]=sample(x)
  return upper(x,Math.acos(spow(clamp(z/r,-1,1),1/.74)),lift)
}
function textile(seed){
  const n=256,data=new Uint8Array(n*n*4),rand=randomStream(seed)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x),u=(x+y)%5
    const f=clamp(195+65*(rand()-.5)+(u===0?19:-3)+11*(rand()-.5),0,255)
    data[i]=f;data[i+1]=f;data[i+2]=Math.min(255,f+3);data[i+3]=255
  }
  const t=new T.DataTexture(data,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter
  t.magFilter=T.LinearFilter;t.needsUpdate=true
  return t
}

export function createBoot(seed) {
  const foot=new T.Group(),leg=new T.Group(),actor=new T.Group()
  actor.add(foot,leg);actor.name='Foot strike · UAL2'
  const rand=randomStream(seed+5433)
  const fabric=textile(seed)
  const buckets=new Map()
  function material(color,roughness=.7,metalness=0,bump=.00042){
    const material=new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,
      ...(bump?{map:fabric,bumpMap:fabric,bumpScale:bump}:{})})
    buckets.set(material,[])
    return material
  }
  const leather=material(0x42474d,.73,.02),rubber=material(0x202327,.66),welt=material(0x383c3e,.66)
  const toe=material(0x282c30,.61,.05),nylon=material(0x24262a,.77,.02)
  const stitches=material(0x616669,.8,0,0),lace=material(0x474a50,.7,.01,.0011)
  const eyelet=material(0x73787b,.26,.87,0),dark=material(0x101212,.68,0,0)
  const twill=material(0x3f444a,.85,.01,.00078),seam=material(0x23252a,.86)
  const append=(mat,geo)=>buckets.get(mat).push(geo)
  function bake(parent){
    for(const [m,parts] of buckets)if(parts.length){
      const combined=mergeGeometries(parts)
      const mesh=new T.Mesh(combined,m)
      mesh.castShadow=true;mesh.receiveShadow=true
      parent.add(mesh)
      for(const g of parts)g.dispose()
      parts.length=0
    }
  }
  // Wrap the heel and vamp over the curved last. Each solid is continuous
  // around the toe so it holds its silhouette from the water side too.
  const pathX=i=>-.069+.295*i
  for(const [mat,lo,hi,bulge] of [[rubber,.006,.022,.003],[welt,.022,.026,.004],[rubber,.026,.032,.002]]){
    append(mat,loft(96,24,(u,v)=>{
      const x=pathX(u),[r]=sample(x),a=v*TAU,cap=Math.min(1,r/.018)
      return [x,tread(x)+lo+(hi-lo)*(.5+cap*.5*spow(Math.sin(a),.3)),(r+bulge*cap)*spow(Math.cos(a),.42)]
    }))
  }
  for(let i=0;i<15;i++)for(const side of [-1,1]){
    const x=-.059+.0197*i
    const width=sample(x)[0]*.89
    if(i===5||i===6||i===14)continue
    append(rubber,new T.BoxGeometry(.014,.0076,width).rotateY(side*.32).translate(x,tread(x)+.005,side*width*.49))
  }
  append(leather,loft(108,40,(u,v)=>upper(pathX(u),Math.PI*v)))
  append(toe,loft(26,38,(u,v)=>upper(.162+.064*u+.023*(1-u)*Math.sin(Math.PI*v),Math.PI*v,.0022)))
  append(nylon,loft(50,22,(u,v)=>at(.015+.123*u-.005*(v-.5)**2,(v-.5)*.041,.0011)))
  for(const side of [-1,1]){
    for(const w of [.001,.0035]){
      const path=[]
      for(let j=0;j<=25;j++) {
        const a=Math.PI*j/25
        const [x,y,z]=upper(.16+.023*Math.sin(a)-w,a,.0016)
        if(side>0)path.push([x,y,z])
      }
      if(path.length)append(welt,cord(path,.00046))
    }
    const panel=(x,h)=>{const a=.18+h+.20*Math.sin((x+.043)*23)
      return upper(x,side===1?a:Math.PI-a,.0018)}
    append(nylon,loft(41,8,(u,v)=>panel(-.064+u*.125,v*.35)))
    append(welt,cord(Array.from({length:42},(_,j)=>panel(-.064+.125*j/41,.35)),.0011))
    for(let i=0;i<58;i++){
      const x=-.053+i*.00445,z=side*(sample(x)[0]+.00225)
      append(stitches,cord([[x,.027+tread(x),z],[x+.0025,.027+tread(x+.0025),z]],.00039))
    }
  }
  const holes=[]
  for(let i=0;i<7;i++){
    const x=.136-[0,.017,.035,.054,.071,.085,.103][i],z=.028-.009*i/6
    const row=[]
    for(const side of [-1,1]){
      const p=at(x,side*z,.0035)
      const angle=Math.atan2(sample(x-.004)[1]-sample(x+.004)[1],.008)
      const g=new T.TorusGeometry(.0044,.00113,8,18).rotateX(-Math.PI*.5+side*.37).rotateZ(-angle).translate(...p)
      append(eyelet,g)
      append(dark,new T.SphereGeometry(.0039,10,7).scale(1,.53,1).translate(...p))
      row.push(p)
    }
    holes.push(row)
    if(!i)continue
    for(const j of [0,1]){
      const a=holes[i-1][j],b=row[1-j]
      const path=[a]
      for(let k=1;k<=8;k++){
        const s=k/9
        path.push(at(a[0]+(b[0]-a[0])*s,a[2]+(b[2]-a[2])*s,.005+.004*Math.sin(s*Math.PI)+j*.0033))
      }
      path.push(b)
      append(lace,cord(path,.0021))
      for(let k=1;k<=8;k+=2){
        const [x0,y0,z0]=path[k]
        append(stitches,cord([[x0-.0005,y0+.00211,z0],[x0+.0001,y0+.00216,z0+.0017]],.00032))
      }
    }
  }
  for(const side of [-1,1]){
    const a=holes[6][side>0?1:0]
    append(lace,cord([a,[.052,.171,.031*side],[.074,.164,.063*side],[.055,.15,.067*side],[.042,.164,.023*side],[.019,.15,.049*side],[.029,.106,.064*side],[.044,.065,.064*side]],.00232))
    append(eyelet,cord([[.044,.065,.064*side],[.048,.052,.064*side]],.00187))
  }
  // A soft collar where the ankle flexes.
  append(nylon,loft(18,44,(u,v)=>[-.004+(.039+.013*u)*Math.cos(v*TAU),.089+.088*u,(.033+.015*u)*Math.sin(v*TAU)]))
  for(const s of [-1,1]){
    for(const k of [.029,.031]) {
      const row=[]
      for(let j=0;j<=32;j++){
        const x=-.044+j*.006
        const a=.25+.22*Math.exp(-(((x-.106)/.047)**2))+.008*(k-.03)*1000
        row.push(upper(x,s===1?a:Math.PI-a,.0018))
      }
      append(welt,cord(row,.00042))
    }
    const row=[]
    for(let i=0;i<32;i++)row.push(at(.036+.111*i/31,s*(.025+i*.00028),.0025))
    append(welt,cord(row,.0011))
  }
  bake(foot)
  const trouser=(u,v,offset=0)=>{
    const a=v*TAU,y=.043+.51*u
    const fold1=y+.014*Math.sin(a*2.5+.7)+.018*Math.cos(a)-.024*Math.sin(a*3.1+y*7.4)
    const fold2=y+.025*Math.cos(a+y*2.15)-.017*Math.sin(2*a+y*4)
    const r=.073+.015*u+.012*(1-Math.exp(-u*14))+.002*Math.cos(a*7+u*5)+offset+
      Math.min(1,.35+u*16)*(.0067*Math.sin(92*fold2)+.0045*Math.sin(139*fold1)+.0032*Math.cos(182*fold1))
    return [r*1.12*Math.cos(a),y+.004*Math.sin(a*3+.4),r*Math.sin(a)]
  }
  append(twill,loft(130,92,(u,v)=>trouser(u,v)))
  for(const v of [.207,.215,.704,.712]) append(seam,cord(Array.from({length:83},(_,i)=>trouser(i/82,v,.00045)),.00079))
  for(const u of [.001,.017])append(seam,cord(Array.from({length:80},(_,i)=>trouser(u,i/80,.00052)),.00092,true))
  bake(leg)
  // Cold melt beads on the leather, with a much sparser crust at the welt.
  const beadMat=material(0x566268,.15,.26,0),snowMat=material(0x99a6b0,.9,0,0)
  const beadGeometry=new T.SphereGeometry(1,7,5)
  function scatter(parent,count,m,fn){
    const mesh=new T.InstancedMesh(beadGeometry,m,count)
    const p=new T.Object3D()
    for(let i=0;i<count;i++){
      const [x,y,z,r]=fn(i)
      p.position.set(x,y,z);p.scale.set(r,r*.85,r);p.updateMatrix()
      mesh.setMatrixAt(i,p.matrix)
    }
    parent.add(mesh)
  }
  scatter(foot,610,beadMat,()=>{
    const x=-.053+.271*rand(),theta=rand()*Math.PI
    return [...upper(x,theta,(x>.17?.002:.0001)),.00026+.00122*rand()**3]
  })
  scatter(foot,300,snowMat,()=>{
    const x=-.056+rand()*.243,side=rand()<.5?1:-1
    return [x,tread(x)+.025+rand()**2*.008,side*(sample(x)[0]+.0035),.00026+.0012*rand()**3]
  })
  scatter(leg,380,snowMat,()=>[...trouser(rand()**2*.26,rand(),.00018),.00022+.00069*rand()**4])
  const up=V(0,1,0),knee=V(0,0,0),target=V(0,0,0)
  function update(state,sole,thickness) {
    const pose=stride(state.t),a=pose.pitch+state.pitch
    const y=thickness*.225+pose.y+.061*Math.sin(pose.pitch)-state.bend*.24+state.pitch*(pose.x+state.hinge)
    foot.position.set(pose.x,y,pose.z)
    foot.rotation.z=a
    leg.position.copy(foot.localToWorld(target.set(0,.098,0)))
    knee.fromArray(pose.knee)
    leg.quaternion.setFromUnitVectors(up,knee.normalize())
    sole.set(pose.x+.079,pose.z,y+.079*Math.sin(a),a)
    actor.visible=state.t<4.1
  }
  return {actor,update,dispose(){
    actor.traverse(obj=>{if(obj.isInstancedMesh)obj.dispose();if(obj.geometry)obj.geometry.dispose()})
    for(const m of buckets.keys())m.dispose()
    fabric.dispose()
  }}
}
