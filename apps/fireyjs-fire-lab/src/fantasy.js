import { BufferGeometry, DoubleSide, Float32BufferAttribute, Vector3 } from 'three'
import { metal, stipple } from './workshop.js'
import { batchRigid } from './batch.js'
import { smooth, TAU } from './math.js'

// The head is a weathered bronze gargoyle. Each section gives x, the
// upper and lower surfaces of the jaw and the half width at the cheek.
function castHead(kit,parent,material,sections) {
  const pos=[],uv=[],ix=[],n=32
  for(let i=0;i<sections.length;i++) {
    const [x,top,base,w]=sections[i]
    for(let j=0;j<=n;j++){
      const a=j*TAU/n
      const lift=Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.79)
      const ridge=1+.016*Math.sin(7*a+.28*i)
      pos.push(x,(top+base)*.5+(top-base)*lift*.5,Math.sin(a)*w*ridge)
      uv.push(j/n,i/(sections.length-1))
      if (i&&j) {
        const k=i*(n+1)+j
        ix.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
      }
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  return kit.mesh(parent,geo,material)
}
// A curved cast tine, with a forged ridge and one continuous silhouette.
function horn(kit,parent,material,start,apex,end,r,wide=1) {
  const pos=[],uv=[],ix=[],n=r>.09?13:9,steps=r>.09?24:12
  const p=new Vector3(),tangent=new Vector3(),side=new Vector3(),up=new Vector3()
  for(let i=0;i<=steps;i++){
    const t=i/steps,u=1-t
    for(let k=0;k<3;k++){
      p.setComponent(k,start[k]*u*u+2*apex[k]*u*t+end[k]*t*t)
      tangent.setComponent(k,(apex[k]-start[k])*u+(end[k]-apex[k])*t)
    }
    tangent.normalize()
    side.set(0,0,1).cross(tangent).normalize()
    up.crossVectors(tangent,side)
    const ring=1+.079*(1-t)*Math.cos(TAU*7*t)
    const size=r*(.008+.992*u**.86)*ring
    for(let j=0;j<=n;j++){
      const a=TAU*j/n
      const x=Math.cos(a)*size*wide,z=Math.sin(a)*size*(1+.118*Math.cos(3*a))
      pos.push(p.x+side.x*x+up.x*z,p.y+side.y*x+up.y*z,p.z+side.z*x+up.z*z)
      uv.push(j/n,t)
      if(i&&j){
        const k=i*(n+1)+j
        ix.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
      }
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  kit.mesh(parent,geo,material)
}

// Cast chevrons nest along each cheek. A raised arris catches the
// moving orange light, while oxide settles in the return behind it.
function scute(kit,root,m,s,x,y,z,size,angle){
  const pos=[],uv=[],ix=[]
  const rows=[[.23,.024,.021],[.129,.134,.075],[-.012,.154,.089],[-.19,.084,.093],[-.353,.003,.13]]
  for(let i=0;i<rows.length;i++){
    const [dx,w,depth]=rows[i]
    for(let j=0;j<7;j++){
      const v=j/3-1
      pos.push(dx+Math.abs(v)*.062,w*v,s*(depth*(1-.82*Math.abs(v))-.051*v*v))
      uv.push(j/6,i/4)
      if(i&&j){
        const k=i*7+j
        ix.push(k-8,k-7,k,k-8,k,k-1)
      }
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(ix)
  g.computeVertexNormals()
  const item=kit.mesh(root,g,m,x,y,z*s)
  item.rotation.z=angle
  item.scale.setScalar(size)
}

export function dragon(kit) {
  const bronze=metal(kit,0x997c53,.464,.67,.0029)
  const scale=metal(kit,0x517773,.463,.541,.0048)
  const rim=metal(kit,0xb89362,.389,.72,.00136)
  const inner=kit.surface(0x231813,.71,.18,{emissive:0xff2d01,emissiveIntensity:.3})
  const eyes=kit.unlit(0xff9610),dark=kit.surface(0x131016,.82)
  const bone=kit.surface(0xa8895d,.424,.464)
  const pedestal=kit.group(kit.object,-2.14,0,0)
  const slate=kit.surface(0x23252e,.79,.18,{bumpMap:stipple(kit),bumpScale:.007})
  kit.lathe(pedestal,slate,[[0,0],[.835,0],[.835,.13],[.751,.19],[.71,.23],[.667,.64],[.73,.69],[.73,.79],[.5,.87],[0,.87]],0,0,0,10)
  for(const [y,r] of [[.147,.806],[.229,.719],[.705,.734],[.791,.722]])kit.ring(pedestal,rim,0,y,0,r,.028,10)
  for(let i=0;i<10;i++){
    const a=TAU*(i+.5)/10
    kit.rod(pedestal,bronze,[.66*Math.sin(a),.177,.66*Math.cos(a)],[.63*Math.sin(a),.7,.63*Math.cos(a)],.034,.026,7)
  }
  const root=kit.group(kit.object,0,1.26,0)
  castHead(kit,root,scale,[[-2.81,.16,-1.23,.04],[-2.43,.34,-1.21,.38],[-2.02,.54,-1.1,.52],
    [-1.57,.79,-.67,.53],[-1.21,.82,-.43,.64],[-.91,.73,-.148,.59],[-.61,.54,.016,.41],
    [-.18,.39,.066,.31],[.045,.425,.07,.29],[.19,.281,.11,.14],[.23,.195,.179,.01]])
  const hinge=kit.group(root,-1.063,-.112,0)
  const jaw=kit.group(hinge,1.063,.112,0)
  castHead(kit,jaw,bronze,[[-1.69,-.04,-.43,.1],[-1.22,-.084,-.56,.37],[-.83,-.146,-.55,.411],
    [-.41,-.321,-.627,.285],[.068,-.394,-.592,.238],[.167,-.403,-.54,.18],[.218,-.451,-.47,.012]])
  castHead(kit,jaw,inner,[[-1.08,.031,-.23,.29],[-.69,.048,-.26,.27],[-.4,-.329,-.386,.18],[.124,-.397,-.48,.13]])
  for(const s of [-1,1]){
    // The hinge runs through two concentric castings. A raised brow
    // and a hooded slit leave the ember visible at grazing angles.
    kit.sphere(root,bronze,-1.13,.025,.44*s,.51,.42,.202)
    kit.rod(root,scale,[-1.063,-.112,.442*s],[-1.063,-.112,.616*s],.249,.191,32)
    kit.ring(root,rim,-1.063,-.112,.628*s,.156,.016,48).rotation.x=0
    kit.ring(root,bronze,-1.063,-.112,.64*s,.094,.009,36).rotation.x=0
    kit.rod(root,bronze,[-1.063,-.112,.611*s],[-1.063,-.112,.688*s],.073,.046,8)
    for(let i=0;i<8;i++){
      const a=i/8*TAU
      kit.sphere(root,rim,-1.063+.126*Math.sin(a),-.112+.126*Math.cos(a),.634*s,.013,.013,.011,9)
    }
    const lid=kit.group(root,-.748,.346,.482*s)
    lid.rotation.z=-.249
    kit.sphere(lid,rim,0,0,0,.209,.121,.073)
    kit.sphere(lid,dark,.012,-.009,.047*s,.177,.084,.057)
    kit.sphere(lid,eyes,.019,-.008,.076*s,.108,.042,.042)
    kit.sphere(lid,dark,.04,-.006,.117*s,.013,.043,.007)
    kit.tube(lid,bronze,[[-.229,.015,.066*s],[-.057,.078,.107*s],[.064,.057,.118*s],[.189,.012,.09*s],[.26,-.04,.046*s]],.032,22)
    kit.tube(lid,rim,[[-.163,-.038,.046*s],[-.019,-.058,.096*s],[.109,-.049,.101*s],[.174,-.017,.086*s]],.01,16)
    kit.tube(jaw,rim,[[-1.11,-.202,.383*s],[-.752,-.429,.374*s],[-.39,-.529,.278*s],[.047,-.531,.224*s],[.189,-.481,.101*s]],.018,22)
    for(let j=0;j<4;j++)scute(kit,jaw,j===1?bronze:scale,s,-.239-.15*j,-.484+.038*j,.26+.037*j,.394,-.111)
    horn(kit,root,bronze,[-.42,.372,.344*s],[-.891,.431,.615*s],[-1.827,.984,.68*s],.084,1.37)
    horn(kit,root,rim,[-.449,.382,.347*s],[-.881,.53,.604*s],[-1.535,.931,.702*s],.035)
    horn(kit,root,scale,[-.57,.304,.413*s],[-.811,.155,.596*s],[-1.27,.283,.673*s],.066,.56)
    kit.tube(root,rim,[[-.13,.113,.296*s],[-.47,.127,.352*s],[-.923,.034,.552*s],[-1.43,.036,.663*s]],.032,22)
    for(let i=0;i<5;i++){
      const x=-.063-.123*i,y=.258+.029*i,z=s*(.267+.0341*i)
      scute(kit,root,i===3?bronze:scale,s,x,y,Math.abs(z),.45,-.346)
    }
    const nostril=kit.sphere(root,dark,.061,.326,.211*s,.112,.052,.066)
    nostril.rotation.z=-.49
    horn(kit,root,rim,[-1.2,.644,.32*s],[-1.57,1.34,.491*s],[-2.23,1.28,.741*s],.167)
    horn(kit,root,bronze,[-1.265,.08,.51*s],[-1.97,.238,.88*s],[-2.24,.724,.93*s],.131)
    horn(kit,root,rim,[-1.31,-.128,.48*s],[-1.772,-.18,.9*s],[-2.19,.042,.92*s],.111)
    for(let i=0;i<8;i++){
      const x=-.77+i*.118, z=s*(.332-i*.015)
      const length=(i===6?.21:.07+kit.rand()*.066)
      horn(kit,root,bone,[x,.083,z],[x-.004,.071-length*.57,z],[x-.047,.044-length,z*.91],.042)
      horn(kit,jaw,bone,[x+.048,-.316-i*.013,z*.88],[x+.046,-.25-i*.013,z*.876],[x+.011,-.219-i*.013,z*.83],.036)
    }
    for(let j=0;j<5;j++)for(let i=0;i<6;i++){
      const x=-1.108-i*.214-j*.042,y=.521-j*.208-i*.031
      const z=.627-.009*i*i-(j-2)**2*.012
      scute(kit,root,(i+2*j)%5===1?bronze:scale,s,x,y,z,1.08+kit.rand()*.097,-.37+.117*j)
    }
  }
  for(let i=0;i<8;i++){
    const x=-.55-i*.249,y=.79-Math.abs(x+1.23)*.39
    horn(kit,root,bronze,[x,y-.091,0],[x-.02,y+.27,.04],[x-.27,y+.36,0],.109)
  }
  const vent=kit.surface(0x301714,.76,.14,{emissive:0xff4004})
  kit.sphere(root,vent,-.676,-.112,0,.146,.11,.157)
  for(const s of [-1,1]) {
    const nostril=kit.sphere(root,vent,.072,.326,.219*s,.072,.038,.058)
    nostril.rotation.z=-.49
  }
  batchRigid(kit,jaw)
  const mount=kit.group(root,-.544,-.148,0)
  mount.rotation.z=-Math.PI*.49
  return {mount,moving:[hinge],animate(t,power,fuel,glow,palette,state){
    const valve=state.valve*state.radiance
    const open=smooth(.008,.634,valve+power*.368)
    hinge.rotation.z=.173*(1-open)-open*(.016+.022*valve+.01*Math.sin(t*5.73))
    const heat=valve*.796+power*.204
    eyes.color.setRGB(.143+heat*2.83,.012+heat*.427,.006)
    vent.emissiveIntensity=heat*(1.9+.43*Math.cos(t*9.73))
    inner.emissiveIntensity=heat*(.174+.072*Math.sin(t*9.1))
  }}
}

export function magic(kit) {
  const gold=metal(kit,0xb28145,.3,.85),black=metal(kit,0x272235,.42,.58)
  const gem=kit.surface(0x183950,.21,.27,{emissive:0x0cc8f8,emissiveIntensity:2})
  const base=kit.group()
  kit.lathe(base,black,[[0,0],[.44,0],[.44,.038],[.39,.06],[.35,.098],[.328,.141],[.196,.186],[.12,.2],[0,.2]],0,0,0,12)
  for(const [r,y] of [[.428,.042],[.35,.096],[.309,.145],[.148,.201]])kit.ring(base,gold,0,y,0,r,.0077,64)
  for(let j=0;j<12;j++){
    const a=TAU*j/12, x=Math.cos(a), z=Math.sin(a)
    const r=kit.box(base,gold,x*.252,.164,z*.252,.161,.009,.012)
    r.rotation.order='YXZ'
    r.rotation.y=-a
    r.rotation.z=-.33
    const jewel=kit.sphere(base,gem,x*.356,.102,z*.356,.016,.016,.016,8)
    jewel.rotation.x=.3
  }
  const orbit=kit.group(base,0,.619,0)
  const bands=[]
  for(let i=0;i<3;i++){
    const band=kit.group(orbit)
    band.rotation.set(i*.76+.36,i*1.6,.6)
    bands.push(band)
    const r=.352+i*.023
    kit.ring(band,gold,0,0,0,r,.0059,120)
    kit.ring(band,black,0,0,0,r-.0057,.0024,120)
    for(let j=0;j<8;j++){
      const a=TAU*j/8
      const x=Math.cos(a)*r,z=Math.sin(a)*r
      const size=j%4===0?.011:.0057
      kit.sphere(band,gold,x,0,z,size*1.21,size*.856,size*1.21,12)
      kit.sphere(band,gem,x,0,z,size*.88,size*1.21,size*.88,10)
    }
    batchRigid(kit,band)
  }
  return {mount:kit.group(base,0,.18,0),moving:[orbit],animate(t,power,fuel,glow,palette,state){
    orbit.rotation.y=.23*t+.106*Math.sin(1.47*t)
    orbit.rotation.x=.28*Math.cos(.64*t)
    for(let i=0;i<bands.length;i++)bands[i].rotation.z=.62+.42*Math.cos(t*(.34+.09*i)+i*2.7)
    gem.emissive.set(palette.light)
    gem.emissiveIntensity=power*(.81+.28*Math.sin(t*3.4))*state.radiance
  }}
}

export function wall(kit) {
  const iron=metal(kit,0x554843,.67,.67,.0029)
  const lip=metal(kit,0x8e8070,.484,.653,.00194)
  const soot=metal(kit,0x29232a,.724,.421,.0031)
  const joints=Array.from({length:5},()=>kit.surface(0x26171b,.88,.15,{emissive:0xff570c,emissiveIntensity:0}))
  const root=kit.group()
  kit.box(root,soot,0,.102,0,7.77,.201,.694)
  for(const z of [-.377,.377]){
    kit.box(root,iron,0,.044,z,7.803,.072,.062)
    kit.box(root,lip,0,.195,z,7.796,.043,.053)
  }
  for(let i=0;i<22;i++){
    const x=(i-10.5)*.352, circuit=Math.min(joints.length-1,Math.round(Math.abs(x)/.79))
    for(const s of [-1,1]){
      kit.box(root,i%3?iron:soot,x,.133,s*.359,.347,.113,.067)
      kit.box(root,lip,x,.231,s*.317,.336,.037,.143)
      kit.box(root,iron,x,.257,s*.178,.048,.051,.23)
      kit.rod(root,lip,[x,.134,.382*s],[x,.134,.412*s],.025,.021,6)
      kit.box(root,joints[circuit],x,.131,s*.394,.196,.011,.008)
    }
    kit.box(root,joints[circuit],x,.206,0,.344,.031,.424)
  }
  return {mount:kit.group(root,0,.203,0),animate(t,power,fuel,glow,palette,state){
    for(let i=0;i<joints.length;i++){
      const age=state.ignitionAge??1
      const delay=i*.087
      const caught=smooth(delay,delay+.218,age)
      joints[i].emissiveIntensity=caught*power*state.radiance*(.564+.112*Math.sin(5.3*t-1.08*i))
    }
  }}
}
