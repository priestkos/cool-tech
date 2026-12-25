import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, SRGBColorSpace } from 'three'
import { random, TAU } from '../src/math.js'

// Needle sprays are grown once onto a cutout. Each bough is a bent strip
// in space. Inclination, reach, offsets and droop depend on its whorl.
function needles(kit,distant) {
  return kit.share(distant?'spruce canopy':'spruce needles',()=>{
    const canvas=document.createElement('canvas')
    canvas.width=512; canvas.height=384
    const ctx=canvas.getContext('2d')
    const rand=random(651)
    ctx.lineCap='round'
    function line(x,y,dx,dy,w,c){
      ctx.strokeStyle=c;ctx.lineWidth=w
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.stroke()
    }
    function shoot(x,y,length,angle,depth) {
      const dx=Math.cos(angle)*length, dy=Math.sin(angle)*length
      line(x,y,dx,dy,depth?depth*2.7:1.75,depth?'#514434':'#374c37')
      const count=depth===2?23:depth===1?10:17
      for(let j=0;j<count;j++){
        const s=(j+rand()*.83)/count
        for(const sign of [-1,1]){
          const a=angle+sign*(.39+rand()*.54)*(1-.24*s)
          const l=length*(.77-s*.59)*(.27+.18*rand())
          const u=x+dx*s,v=y+dy*s
          if(depth>0)shoot(u,v,l,a,depth-1)
          else {
            const len=6+rand()*11
            const glint=rand()
            line(u,v,Math.cos(a)*len,Math.sin(a)*len,distant?1.16+rand()*1.085:1.08+rand()*1.04,glint>.75?'#a9b980':glint>.28?'#789466':'#314934')
          }
        }
      }
    }
    shoot(1,192,447,0,2)
    const map=kit.own(new CanvasTexture(canvas))
    map.colorSpace=SRGBColorSpace
    map.anisotropy=4
    return map
  })
}
// A distant tree spends its triangles on overlapping whorls. Preserve
// the silhouette under minification with wider, staggered branch fans.
export function boughs(seed=137, rings=20,sections=3) {
  const distant=sections<3
  const rand=random(seed),pos=[],uv=[],colors=[],ix=[]
  for(let j=0;j<rings;j++){
    const t=j/rings, y=.15+.85*t, n=5+Math.floor(rand()*3)
    const phase=j*2.399
    for(let i=0;i<n;i++){
      const a=phase+TAU*(i+rand()*.38)/n
      const x=Math.cos(a), z=Math.sin(a)
      const reach=distant?(.021+.26*(1-t)**.768)*(.578+rand()*.447):
        (.026+Math.pow(1-t,.93)*.225)*(.57+rand()*.5)
      const breadth=reach*(distant?.309+.294*rand():.29+.246*rand())
      const tilt=(rand()-.5)*.8
      const light=.5+rand()*.6
      const level=distant?y+.85/rings*(.492*Math.sin(a*4.77+phase*1.336)+.19*(light-.64)):y
      const droop=reach*(.17+.59*rand())-t*.018
      for(let layer=0;layer<2;layer++){
        const angle=tilt+layer*1.35
        const base=pos.length/3
        for(let l=0;l<=sections;l++){
          const s=l/sections
          for(const side of [-1,1]){
            const slope=1.02-.36*s*s
            const d=breadth*side*Math.cos(angle)*slope
            const f=.24+.76*s
            pos.push(x*reach*s+z*d, level-droop*s-.025*Math.sin(s*3.1)+Math.sin(angle)*breadth*side*slope,z*reach*s-x*d)
            colors.push(light*f*.69,light*f,light*f*.79)
            uv.push(s,(1+side)*.5)
          }
          if(l>0){
            const k=base+2*l
            ix.push(k-2,k-1,k,k-1,k+1,k)
          }
        }
      }
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  return geo
}
// Rotate the whole instance around its foot, preserving the original
// anisotropic canopy scale and the shared bend of stem and branches.
export function topple(matrix,id,rest,fall,cos,sin,size,sway){
  const {dx,dz,x,y,z}=fall
  const m=matrix.array,o=id*16
  for(let k=o;k<=o+12;k+=4){
    const origin=k===o+12
    const r=origin||k===o+4?1:size
    const u=rest[k]*r-(origin?x:0)+sway*(k===o+4?1:origin?.455:0)
    const v=rest[k+1]-(origin?y:0)
    const w=rest[k+2]*r-(origin?z:0)
    const side=dx*u+dz*w
    const slide=side*(cos-1)+sin*v
    m[k]=u+dx*slide+(origin?x:0)
    m[k+1]=cos*v-sin*side+(origin?y:0)
    m[k+2]=w+dz*slide+(origin?z:0)
  }
}

export function conifers(kit,trees,options={}) {
  const {rand}=kit
  const sections=options.sections??3
  const pine=kit.surface(0xffffff,.93,0,{map:needles(kit,sections<3),vertexColors:true,side:DoubleSide,alphaTest:.43,alphaToCoverage:true})
  const bark=kit.surface(0x2d211b,.97)
  const template=boughs(486,options.rings||18,sections)
  const leaves=kit.instances(kit.object,template,pine,trees.length,(o,i,tint)=>{
    const [x,y,z,h]=trees[i]
    o.position.set(x,y,z);o.rotation.y=rand()*TAU
    o.scale.set(h*(.79+rand()*.3),h,h*(.78+rand()*.39))
    tint.setScalar(.51+rand()*.48)
  })
  const trunk=kit.cylinder(kit.object,bark,0,0,0,.002,.013,1,7)
  const stems=kit.instances(kit.object,trunk.geometry,bark,trees.length,(o,i,tint)=>{
    const [x,y,z,h]=trees[i]
    o.position.set(x,y+h*.455,z)
    o.scale.set(h,h*.93,h)
    tint.setScalar(.63+rand()*.52)
  })
  trunk.removeFromParent()
  return {leaves,stems}
}
