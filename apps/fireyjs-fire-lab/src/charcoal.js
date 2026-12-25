import {
  BufferGeometry, Float32BufferAttribute, Int16BufferAttribute, MeshStandardMaterial, RepeatWrapping, TextureLoader,
  Quaternion, Vector3, Vector4
} from 'three'
import { clamp, periodic, random, smooth, TAU } from './math.js'
import { fragmentKernel } from './shader.js'

// The texture contains cold, unlit carbon. A cell carries heat exposure,
// ash deposition, a phase and a surface class. The same fissure can
// therefore be black, cherry red or incandescent as oxygen reaches it.
const carbonField=`
  vec2 grain=localPos.xy;
  float fiber=localPos.z;
  float broad=localPos.w;
  float zone=detail.x;
  float ash=detail.y;
  float phase=detail.z;
  float kind=detail.w;
  float t=fyHeat.x;
  float activity=fyHeat.y;
  float spent=fyHeat.z;
  float block=smoothstep(.35,.8,kind);
  float chip=block*(1.0-smoothstep(1.3,1.7,kind));
  float core=smoothstep(2.5,2.9,kind);
  float endFace=smoothstep(1.4,1.8,kind)*(1.0-core);
  // A slow oxygen front crosses many fragments. The coordinates live in
  // the unburnt fuel, so moving a torch or parenting a hearth cannot
  // slide a texture across its surface. A split is hot only at its source.
  vec2 bed=fySeat.xy;
  vec2 wind=fyAir.xy;
  float through=dot(bed,wind);
  float surge=t*(1.12+.773*length(wind));
  float wave=sin(surge-bed.x*3.13-bed.y*1.83-3.74*through);
  float curl=sin(.617*surge+bed.y*5.58-.977*wave+1.773*bed.x);
  float pocket=sin(5.3*bed.x-4.9*bed.y+.334*phase+.69*surge+1.39*curl);
  float air=smoothstep(-.83,1.18,.78*wave+.68*curl+.74*pocket);
  float breathe=.47*sin(t*1.352+phase+grain.x*6.283185)+.37*sin(grain.y*8.0-t*.842+phase*.69);
  float gust=sin(t*3.18-grain.y*17.0+phase+1.52*breathe);
  vec2 v=bed-fyAir.zw;
  float under=exp(-dot(v,v)*3.76);
  vec2 away=bed-fyKnot.xy;
  float shower=fyKnot.z*exp(-dot(away,away)*57.0);
  float draw=.77+.346*air+.172*breathe+.026*gust+.16*under*(fyKnot.w-.65)+.39*shower;
  fiber=mix(fiber,broad,.16+.11*chip);
  float seam=1.0-smoothstep(.056,.179,fiber+.12*(broad-.218));
  float cleft=1.0-smoothstep(.032,.139,fiber);
  float rind=smoothstep(.12,.347,fiber);
  float pale=smoothstep(.195,.48,fiber+ash*.086+.27*(broad-.21));
  float powder=clamp(ash+.357*spent+.28*(broad-.267),.0,1.0)*(.31+.69*rind);
  float surface=.003+.007*rind+.051*fiber+.24*powder*(.19+.81*pale)+pale*.024;
  float root=zone*draw;
  float opening=smoothstep(.1,.62,zone+.17*(air-.5)-.16*ash);
  float inside=(.237*seam+.144*cleft+.37*(.247-broad))*opening+.103*(air-.5)+.28*shower*seam;
  float blanket=(.267+.23*rind)*powder+.132*rind+.152*pale;
  float temp=root+inside-blanket+fyHeat.w*under*opening*(.052+.157*seam);
  temp=mix(temp,root+.7*inside-.13*rind-.23*powder,core);
  temp=temp*(.41+.59*sqrt(clamp(activity,.0,1.7)));
  float red=smoothstep(.327,.781,temp);
  float gold=smoothstep(.719,1.267,temp);
  float white=smoothstep(1.29,1.883,temp);
  float glaze=smoothstep(.51,1.23,temp)*smoothstep(.0,.49,seam+.21);
  float scale=activity*(.48+.52*smoothstep(.13,.96,zone))*(1.0-.49*endFace);
  float hot=.308+seam*.593+.091*chip+.139*core;
  vec3 heat=vec3(.62*red+2.68*gold+2.74*white,.012*red+.348*gold+1.77*white,.0011*red+.009*gold+.177*white);
  vec3 glow=heat*scale*hot+vec3(.31,.012,.002)*glaze*scale;
  return vec4(glow,surface*(.41+.59*(1.0-core)));
`

// Read the relief at construction time only. Macro cracks become physical
// notches at the same UVs as the dark channels in the carbon material.
function reliefHeight(map){
  if(typeof document==='undefined'||!map.image?.width)return ()=>0
  const side=256,mask=side-1
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=side
  const c=canvas.getContext('2d',{willReadFrequently:true})
  c.drawImage(map.image,0,0,side,side)
  const data=c.getImageData(0,0,side,side).data
  const shade=(x,y)=>data[4*((x&mask)+side*(y&mask))+1]
  return (u,v)=>{
    const x=u*side-.5,y=(1-v)*side-.5
    const a=Math.floor(x),b=Math.floor(y),p=x-a,q=y-b
    const value=(1-q)*((1-p)*shade(a,b)+p*shade(a+1,b))+q*((1-p)*shade(a,b+1)+p*shade(a+1,b+1))
    return 1-smooth(18,53,value)
  }
}

// A single PBR carbon surface for the whole bed. Keep the host light,
// shadows, bump mapping, IBL and material output transform intact.
export async function prepareCarbon(kit,renderer,quality='balanced'){
  let texture
  if(typeof document!=='undefined'){
    const url=new URL('./charcoal.webp',import.meta.url)
    texture=kit.own(await new TextureLoader().loadAsync(url.href))
    texture.wrapS=texture.wrapT=RepeatWrapping
    texture.anisotropy=quality==='high'?8:4
  }else{
    // Geometry and thermal updates also run in a renderer-free Node host.
    texture=kit.map(new Uint8Array([57,57,57,255]),1,1)
  }
  const fyHeat=new Vector4(0,1,0,0),fyAir=new Vector4(0,0,0,0),fyKnot=new Vector4(0,0,0,1)
  const uniforms={fyHeat,fyAir,fyKnot,fySeat:null}
  const props={color:0xffffff,roughness:.913,metalness:.032,bumpMap:texture,bumpScale:.00079}
  let material
  if(renderer?.isWebGPURenderer){
    const [{MeshStandardNodeMaterial},tsl]=await Promise.all([import('three/webgpu'),import('three/tsl')])
    material=kit.own(new MeshStandardNodeMaterial(props))
    const {texture:sample,uv,vec4,vec3,varying,attribute,uniform,wgslFn,glslFn}=tsl
    const gpu=!!renderer.backend?.isWebGPUBackend
    const code=fragmentKernel('fyCarbon',carbonField,uniforms,null,gpu)
    const field=(gpu?wgslFn:glslFn)(code)(
      vec4(uv(),sample(texture).g,sample(texture).level(3).g),
      varying(attribute('fyCarbonCell','vec4')),uniform(fyHeat),uniform(fyAir),uniform(fyKnot),
      vec4(varying(attribute('fyHearth','vec2')),0,0))
    material.colorNode=vec3(1,.944,.903).mul(field.w)
    material.emissiveNode=field.rgb
  }else{
    material=kit.own(new MeshStandardMaterial({...props,map:texture}))
    material.customProgramCacheKey=()=> 'firey-carbon-2'
    material.onBeforeCompile=shader=>{
      for(const [k,value] of Object.entries({fyHeat,fyAir,fyKnot}))shader.uniforms[k]={value}
      shader.vertexShader='attribute vec4 fyCarbonCell; varying vec4 fyCoal; attribute vec2 fyHearth; varying vec2 fyOrigin;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n fyCoal=fyCarbonCell; fyOrigin=fyHearth;')
      const fn=fragmentKernel('fyCarbon',carbonField,uniforms,null,false)
      shader.fragmentShader='uniform vec4 fyHeat,fyAir,fyKnot; varying vec4 fyCoal; varying vec2 fyOrigin;\n'+fn+'\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          vec4 carbon=fyCarbon(vec4(vMapUv,texture2D(map,vMapUv).g,textureLod(map,vMapUv,3.).g),fyCoal,fyHeat,fyAir,fyKnot,vec4(fyOrigin,0.,0.));
          diffuseColor.rgb=vec3(1.,.944,.903)*carbon.w;
        `)
        .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=carbon.rgb;')
    }
  }
  function respond(state,radius,width) {
    const {time,center,fracture,draftX,draftZ,radiance}=state
    const scale=width/radius
    fyAir.set(draftX,draftZ,scale*(center?.x??0),scale*(center?.z??0))
    const heat=fracture?fracture.strength*Math.exp(-4.83*(time-fracture.time)):0
    fyKnot.set(scale*(fracture?.x??0),scale*(fracture?.z??0),heat,radiance)
  }
  kit.carbon={material,fyHeat,quality,recess:reliefHeight(texture),respond}
}

function patch(){
  const positions=[],indices=[],uv=[],cells=[]
  function vertex(x,y,z,u,v,heat,ash,phase,kind){
    positions.push(x,y,z)
    uv.push(u,v)
    cells.push(heat,ash,phase,kind)
    return positions.length/3-1
  }
  function finish(radius,log){
    const geo=new BufferGeometry()
    geo.setIndex(indices)
    geo.setAttribute('position',new Float32BufferAttribute(positions,3))
    geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
    geo.setAttribute('fyCarbonCell',new Float32BufferAttribute(cells,4))
    // Quantised rest positions cost four bytes per vertex.
    const site=new Int16BufferAttribute(new Int16Array(2*positions.length/3),2,true)
    const v=new Vector3()
    for(let i=0;i<site.count;i++){
      v.fromArray(positions,i*3)
      if(log)v.applyQuaternion(log.quaternion).add(log.position)
      site.setXY(i,clamp(v.x/radius,-1,1),clamp(v.z/radius,-1,1))
    }
    geo.setAttribute('fyHearth',site)
    geo.computeVertexNormals()
    return geo
  }
  return {vertex,indices,finish}
}

// Solid clinker, broken splinters and fine ash are drawn as one indexed
// bed. Each fragment has its own chipped section, temperature and UV patch.
function clinkerBed(kit,radius,spent){
  const {quality}=kit.carbon
  const p=patch(),idx=p.indices,rand=random(kit.seed+1789),noise=periodic(64,kit.seed+931)
  const R=radius
  function temperature(x,z){
    const d=Math.hypot(x,z)
    const hearth=.458+.897*noise(x*2.71,z*2.71)+.383*noise(x*6,z*6)
    return hearth*(1-.83*smooth(.52,1.04,d))
  }
  function base(x,z){
    return .017+.062*(1-smooth(.4,1,Math.hypot(x,z)))+.047*noise(4*x,4*z)
  }
  // Develop one continuous UV sheet down the shoulders of the piece.
  // The bevel doubles back in space but its texture never folds, so the
  // top can chip away without radial spokes or a seam along the side.
  const coarse=quality==='preview',fine=quality==='high'
  const tiers=coarse?[[.68,0,1.52],[1,.55,1.234],[.84,.93,.89],[.49,.987,.51]]:
    [[.72,0,1.54],[.98,.37,1.34],[1,.69,1.137],[.91,.891,.964],[.704,.976,.72],[.362,1,.364]]
  const debris=[[.81,0,1.36],[1,.65,1.12],[.73,.98,.753]]
  function cinder(x,z,r,flake){
    const small=r<.042
    const n=small?6:coarse?7:fine?15:11
    const rings=small?debris:tiers
    const angle=rand()*TAU,dx=Math.sin(angle),dz=Math.cos(angle)
    const a=rand(),b=rand(),phase=40*rand()
    const length=r*(.83+rand()**2*.96),width=r*(.49+.51*rand())
    const h=r*(flake?.11+.15*rand():.55+.72*rand())
    const cap=(rand()-.5)*.49,skew=(rand()-.5)*.38
    const hot=temperature(x,z)*(.66+.51*rand())
    const mineral=noise(x*3.47+61,z*3.47+19)
    const salt=clamp(mineral*1.12+.91*rand()-.56+(spent?.109:0))
    const y=base(x,z)-(flake?.011:h*(.39+.32*rand()))
    const lean=(rand()-.46)*.57,rock=rand()*TAU
    let last
    for(let i=0;i<rings.length;i++){
      const [inset,t,scale]=rings[i]
      for(let j=0;j<n;j++){
        const angle=TAU*j/n
        const sn=Math.sin(angle),cs=Math.cos(angle)
        const shear=1/Math.pow(sn**4+cs**4,.25)
        const cut=1/Math.max(1,(sn*Math.cos(rock)+cs*Math.sin(rock))/.747)
        const facet=noise(phase+2.17*sn,1.97*cs+t*.23)
        const grain=noise(phase+.271+5*sn,4*cs+.54*t)
        const shape=(.36+.64*shear)*cut*(.777+facet*.277+grain*.154)
        const tx=sn*inset*shape+cap*t
        const tz=cs*inset*shape+skew*t
        const px=x+length*tx*dx+width*tz*dz,pz=z+length*tx*dz-width*tz*dx
        const u=a+length*sn*scale*.706,v=b+width*cs*scale*.803
        const py=t+lean*tx+.109*tz+inset*((grain-.51)*.145+(facet-.5)*.123)-kit.carbon.recess(u,v)*.064
        const crust=smooth(.3,1,t)
        const heat=flake?.049:hot*(1.26-.654*crust+.109*tz+.241*(grain-.47))
        const ash=flake?.72+.28*b:salt*(.47+.73*crust)
        last=p.vertex(px*R,(y+h*py)*R,pz*R,u,v,heat,ash,phase,1)
        if(i>0){
          const prev=j?last-1:last+n-1
          idx.push(prev-n,prev,last-n,last-n,prev,last)
        }
      }
    }
    const tip=p.vertex((x+length*dx*cap+width*dz*skew)*R,(y+h*(1.015+lean*cap+.109*skew))*R,
      (z+length*dz*cap-width*dx*skew)*R,a,b,flake?.05:hot*.579,flake?.95:salt*1.13,phase,1)
    for(let j=0;j<n;j++)idx.push(tip,last-j,j===n-1?last:last-j-1)
  }

  // The porous bed beneath the chunks holds most of the radiance. Its
  // pattern continues through the gaps between separate pieces of fuel.
  const sides=76,layers=18
  for(let i=0;i<=layers;i++){
    for(let j=0;j<=sides;j++){
      const a=j*TAU/sides,d=.984*i/layers
      const x=d*Math.sin(a),z=d*Math.cos(a)
      const heat=temperature(x,z)*(.718+.38*noise(x*12,z*12))
      const id=p.vertex(x*R,(base(x,z)-.024)*R,z*R,x*.59,z*.77,heat,.21,noise(x,z)*12,3)
      if(i&&j){
        const prev=id-sides-1
        idx.push(prev-1,id-1,id,prev-1,id,prev)
      }
    }
  }
  const count=361
  for(let i=0;i<count;i++){
    const a=TAU*(i*.61803398875+.029*rand()),d=.916*Math.sqrt((i+.27)/count)
    const size=(.049+.074*rand()**1.39)*(1-.34*smooth(.68,.95,d))
    cinder(Math.cos(a)*d,Math.sin(a)*d,size,false)
  }
  for(let i=0;i<count*(coarse?.46:fine?1.81:1.04);i++){
    const d=Math.sqrt(rand())*.978,a=rand()*TAU
    cinder(Math.cos(a)*d,Math.sin(a)*d,.009+.036*rand()**1.56,rand()>.63)
  }
  return p.finish(radius)
}

// A split has several planed sides and a rounded bark edge. Continuous
// grain maps run parallel to the billet. Deep checks also break the ends.
function billet(kit,parent,from,to,radius,rand,spent,bedRadius){
  const A=new Vector3(...from),B=new Vector3(...to)
  const length=A.distanceTo(B)
  const body=kit.group(parent)
  body.position.copy(A).lerp(B,.5)
  body.quaternion.setFromUnitVectors(new Vector3(0,1,0),B.sub(A).normalize())
  body.rotateY(rand()*TAU)
  const localUp=new Vector3(0,1,0).applyQuaternion(body.quaternion.clone().invert())
  const p=patch(),idx=p.indices
  const n=kit.carbon.quality==='preview'?40:kit.carbon.quality==='balanced'?74:104
  const segments=Math.floor(n*.85)
  const phase=rand()*25,u0=rand(),v0=rand()
  const noise=periodic(64,Math.floor(rand()*1e8))
  const checks=Array.from({length:7},()=>[rand()*TAU,.032+rand()*.077,rand()*.105+.036])
  const low=[],high=[]
  for(let i=0;i<=segments;i++){
    const v=i/segments,centered=2*v-1, rim=Math.abs(centered)
    const head=smooth(.76,1,rim)
    const angleShift=.086*Math.sin(5.2*v+phase)
    const warp=.89+.079*Math.cos(v*6.28+phase)+.084*rim
    for(let j=0;j<=n;j++){
      const a=TAU*(j%n)/n
      const x=Math.sin(a),z=Math.cos(a)
      const depth=noise(5*x+13*v,5*z+2*v)
      const wide=noise(x+v*3.1+phase,z-v)
      const split=noise(15*x+1.9*v,15*z-.83*v)
      let cut=0
      for(const check of checks){
        const dist=Math.abs(a-check[0]+angleShift*.49)
        cut=Math.max(cut,check[2]*(1-smooth(.008,check[1],Math.min(dist,TAU-dist))))
      }
      const char=smooth(.25,.79,.64*wide+.36*split)
      const profile=1.03/Math.max(1,1.53*x,-1.23*z,1.052*z-.51*x)
      const u=u0+j/n+.026*angleShift+.017*wide
      const row=v0+v*length/(TAU*radius)+.026*(depth-.5)
      const cleft=kit.carbon.recess(u,row)
      const relief=profile*warp*(.86+.125*split+.075*wide+.035*depth-.063*spent)-cut*(.54+.64*head)-.06*cleft
      const px=radius*(x*relief+.059*Math.cos(v*4.6))
      const pz=radius*(z*relief+.074*Math.sin(v*6.6+phase))
      const chip=head*centered*radius*(.193*(split-.65)+.14*(wide-.51)-cut*1.56-.076*char-.11*cleft+.137*x)
      const py=length*(v-.5)+chip
      const up=localUp.x*x+localUp.z*z
      const inside=1-smooth(.29,.98,rim)
      const patina=-.019+.38*wide+.23*char+.154*up-.261*depth+.18*spent*wide
      const hot=.124+inside*(.41+.289*wide)+.146*split-.167*up+.81*cut-.082*head+.072*cleft
      const k=p.vertex(px,py,pz,u,row,hot*(1+spent*.08),patina+spent*.174,phase,0)
      if(i&&j){
        const l=k-n-1
        idx.push(l-1,l,k,l-1,k,k-1)
      }
      if(i===0||i===segments)(i?high:low).push([px,py,pz,hot,patina])
    }
  }
  // Support the ragged perimeter with several rows of end grain. Only
  // the outer collar follows the chips on the bark. The cut face itself
  // has an eccentric pith, growth rings and a few checks into the grain.
  const rings=kit.carbon.quality==='preview'?5:kit.carbon.quality==='balanced'?11:16
  const splits=checks.filter((_,k)=>k%2===0).map(([a,w,d])=>[Math.cos(a),Math.sin(a),w,d])
  for(const [sign,ring] of [[-1,low],[1,high]]){
    const cx=.47+u0,cz=.52+v0,off=.11*Math.sin(phase+sign*3.4)
    const pith=p.vertex(0,sign*(length/2-radius*.079),0,cx,cz,.172,.34+spent*.17,phase+7,2)
    const face=(a,b,c)=>sign>0?idx.push(a,b,c):idx.push(c,b,a)
    for(let i=1;i<=rings;i++){
      const t=i/rings,rho=1.36*t-.36*t*t
      const rim=smooth(.793,1,rho)
      const start=pith+1+(i-1)*n
      for(let j=0;j<n;j++){
        const [px,py,pz,hot,ash]=ring[j]
        const x=px*rho/radius,z=pz*rho/radius
        const large=noise(2.4*x+phase,2.3*z+sign*6)-.5
        const fine=noise(13.71*x+sign*3,11.38*z+phase)-.5
        const growth=.5+.5*Math.sin(31*Math.hypot(x-off,z+.171)+large*2.7+fine*.48)
        const u=cx+.183*x,v=cz+.187*z
        const recess=kit.carbon.recess(u,v)
        let split=0
        for(const [c,s,w,d] of splits){
          const across=Math.abs(c*x-s*z+large*.043+fine*.019)
          split=Math.max(split,(1-smooth(.009,w*.72+.019,across))*smooth(.084,.623,s*x+c*z+d))
        }
        const plane=.137*x-.073+large*.061+fine*.029-.012*growth-.023*recess-.086*split
        const y=sign*(length/2+radius*plane)
        const live=.084+.166*recess+.312*split+.039*growth+.113*spent
        const powder=.229+.18*spent+.137*growth+.122*large-.248*split
        p.vertex(px*rho,rim===1?py:y+(py-y)*rim,pz*rho,u,v,
          live+rim*(.79*hot-live),powder+rim*(ash+.11-powder),phase+7,2)
        const a=start+j,b=start+(j+1)%n
        if(i===1)face(pith,a,b)
        else {face(a-n,a,b);face(a-n,b,b-n)}
      }
    }
  }
  const geo=p.finish(bedRadius,body)
  const norm=geo.attributes.normal,tmp=new Vector3(),other=new Vector3()
  for(let i=0;i<=segments;i++){
    const left=i*(n+1),right=left+n
    tmp.fromBufferAttribute(norm,left).add(other.fromBufferAttribute(norm,right)).normalize()
    norm.setXYZ(left,tmp.x,tmp.y,tmp.z);norm.setXYZ(right,tmp.x,tmp.y,tmp.z)
  }
  const log=kit.mesh(body,geo,kit.carbon.material)
  log.name='split oak'
  return body
}

const timber=[
  [[-.82,.219,-.421],[.751,.234,-.263],.188],
  [[-.662,.231,.436],[.846,.212,.301],.173],
  [[-.759,.472,-.394],[-.186,.482,.684],.171],
  [[-.027,.454,-.653],[.588,.448,.524],.133],
  [[-.587,.361,-.594],[.566,.752,.207],.142]
]
const remains=[
  [[-.864,.166,-.218],[.556,.191,-.387],.147],
  [[-.143,.152,.429],[.761,.168,.104],.123],
  [[-.523,.195,.513],[-.203,.474,-.632],.158],
  [[.028,.137,-.143],[.639,.402,.352],.087]
]
export function hearth(kit,parent,{radius=.48,y=0,logs=5,heat=1,spent=false}={}){
  const root=kit.group(parent,0,y,0),parts=[]
  const bed=kit.mesh(root,clinkerBed(kit,radius,spent),kit.carbon.material)
  bed.name='Charcoal • ash, clinker and fissures'
  const rand=random(kit.seed+715),seedPhase=kit.seed*.073
  for(const [from,to,r] of (spent?remains:timber).slice(0,logs)){
    const scale=p=>p.map(x=>x*radius)
    const log=billet(kit,root,scale(from),scale(to),r*radius,rand,Number(spent),radius)
    const axis=new Vector3(0,1,0).applyQuaternion(log.quaternion)
    const half=.5*radius*Math.hypot(to[0]-from[0],to[1]-from[1],to[2]-from[2])
    const roll=(parts.length%2?-1:1)*(.294+.098*Math.sin(seedPhase+parts.length*1.73))
    parts.push({log,axis,half,roll,rest:log.quaternion.clone(),origin:log.position.clone()})
  }
  const axisNow=new Vector3(),settle=new Quaternion()
  const rear=.286+.074*rand(),front=.515+.081*rand()
  let previous=-1,settled=0
  function update(time,power=1,remaining=1){
    const left=Math.sqrt(clamp(remaining)),fall=1-left
    // Fuel is the clock for both supports. A pocket yields quickly,
    // exposes a hotter face, then settles under the remaining load.
    const a=clamp((fall-rear)/.014),b=clamp((fall-front)/.012)
    const dropA=a*a,dropB=b*b
    const breathing=dropA*(1-smooth(rear+.014,rear+.047,fall))+
      dropB*(1-smooth(front+.012,front+.041,fall))
    kit.carbon.fyHeat.set(time,power*heat,fall,breathing)
    settled=Number(a>=1)+Number(b>=1)
    if(remaining===previous)return
    previous=remaining
    const radial=.237+.763*left,long=.59+.41*left
    root.scale.y=.74+.26*left
    // Reconstruct a straight centreline through the new support heights.
    // The bottom pair can roll independently. The top pieces follow both
    // heights, so a change of slope does not bend the wood on a seek.
    const back=radial+.156*(fall-dropA),near=radial+.133*(fall-dropB)
    const support=z=>back+(near-back)*clamp(.5+z*1.49)
    for(const {log,origin,axis,rest,half,roll} of parts){
      const f=clamp(.5+origin.z*1.49/radius)
      const r=back+(near-back)*f
      const center=origin.y-radius*.084
      const ya=(center-axis.y*half)*support((origin.z-axis.z*half)/radius)
      const yb=(center+axis.y*half)*support((origin.z+axis.z*half)/radius)
      axisNow.set(axis.x*long,(yb-ya)/Math.max(.0001,half*2),axis.z*long)
      const turn=roll*((1-f)*dropA+f*dropB)
      const travel=turn*radius*.114*r
      log.scale.set(r,axisNow.length(),r)
      settle.setFromUnitVectors(axis,axisNow.normalize())
      log.quaternion.copy(rest).premultiply(settle)
      log.rotateY(turn)
      log.position.set(origin.x*long+travel*axis.z,radius*.084+(ya+yb)*.5,origin.z*long-travel*axis.x)
    }
  }
  update(0)
  return {object:root,update,radius,get settled(){return settled}}
}
