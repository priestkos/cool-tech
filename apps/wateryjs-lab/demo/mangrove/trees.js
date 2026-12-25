import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { random, ridge, smooth, turn } from '../seed.js'

// Rhizophora in plain shapes: a trunk on arched prop roots, some of which
// touch down twice, and a few aerial roots which hang from the limbs. All
// tubes share one builder. A root starts on the axis of its parent and ends
// below the mud, so neither joint can open.
const up=new Vector3(0,1,0)
const point=(a,b,c,t,out)=>{
  const s=1-t
  return out.set(s*s*a.x+2*s*t*b.x+t*t*c.x,s*s*a.y+2*s*t*b.y+t*t*c.y,s*s*a.z+2*s*t*b.z+t*t*c.z)
}
const curve=(a,b,c,n)=>Array.from({length:n+1},(_,i)=>point(a,b,c,i/n,new Vector3()))

export function createTree({x,z,bed,seed,near=true,height=3.5}){
  const rand=random(seed),tubes=[],tips=[]
  const tube=(line,r0,r1,kind)=>{const t={line,r0,r1,kind};tubes.push(t);return t}
  const floor=bed(x,z),lean=rand()*turn,tilt=.1+.16*rand()
  const base=new Vector3(x,floor-.12,z)
  const crown=new Vector3(x+Math.cos(lean)*tilt*height,height*.8,z+Math.sin(lean)*tilt*height)
  const bend=new Vector3(x+.1*Math.cos(lean+1.7),height*.4,z+.1*Math.sin(lean+1.7))
  const trunk=tube(curve(base,bend,crown,near?18:8),.082+.02*rand(),.046,'trunk')
  const axis=y=>{
    // The trunk is nearly upright: find the station by height.
    const {line}=trunk
    let i=1
    while(i<line.length-1&&line[i].y<y)i++
    return new Vector3().lerpVectors(line[i-1],line[i],(y-line[i-1].y)/(line[i].y-line[i-1].y))
  }
  const count=near?11+Math.floor(4*rand()):7,first=rand()*turn
  const land=(from,angle,reach,rise)=>{
    const ex=from.x+Math.cos(angle)*reach,ez=from.z+Math.sin(angle)*reach
    const end=new Vector3(ex,bed(ex,ez)-.14,ez)
    // The bend stays above both ends: out first, then down.
    const k=.76+.16*rand(),side=.22*reach*(rand()-.5)
    const mid=new Vector3(from.x+(ex-from.x)*k-Math.sin(angle)*side,from.y+rise,from.z+(ez-from.z)*k+Math.cos(angle)*side)
    return [from,mid,end]
  }
  for(let i=0;i<count;i++){
    // The golden angle avoids both a regular star and two roots in one place.
    const angle=first+i*2.39996+.5*(rand()-.5)
    const start=.34+1.05*(i+.6*rand())/count,reach=.3+.62*start*(.75+.6*rand())
    const r=.027+.011*rand()
    const arch=curve(...land(axis(start),angle,reach,.04+.12*rand()),near?15:7)
    tube(arch,r*1.18,r*.86,'root')
    if(near&&rand()<.5){
      const at=Math.round((.42+.16*rand())*15),spur=angle+(rand()<.5?-1:1)*(.35+.6*rand())
      tube(curve(...land(arch[at].clone(),spur,.28+.45*rand(),.05+.06*rand()),12),r*.84,r*.7,'root')
    }
  }
  const limbs=near?7:5
  for(let i=0;i<limbs;i++){
    const a=lean+i*2.4+.7*rand(),from=axis(height*(.5+.28*i/limbs)),l=.75+.75*rand()
    const tip=new Vector3(from.x+Math.cos(a)*l,from.y+.35+.55*rand(),from.z+Math.sin(a)*l)
    const line=curve(from,new Vector3(from.x+Math.cos(a)*l*.55,from.y+.07,from.z+Math.sin(a)*l*.55),tip,near?8:4)
    tube(line,.032,.012,'limb')
    tips.push(...line.slice(line.length>>1))
    if(near&&i<3&&rand()<.75){
      // Young aerial roots are straight and pale. Some have not reached the water.
      const top=line[2+Math.floor(3*rand())],low=rand()<.5?.16+.5*rand():bed(top.x,top.z)-.1
      tube(curve(top.clone(),new Vector3(top.x+.05*(rand()-.5),(top.y+low)/2,top.z+.05*(rand()-.5)),
        new Vector3(top.x+.12*(rand()-.5),low,top.z+.12*(rand()-.5)),10),.013,.011,'aerial')
    }
  }
  tips.push(crown)
  return {x,z,tubes,tips}
}

// Where the tubes pass the water level: an ellipse per root, stretched along
// its lean. The same contour steers the current, the film and the foam.
export function waterline(trees,level=0){
  const found=[]
  for(const {tubes} of trees)for(const {line,r0,r1} of tubes)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i]
    if((a.y-level)*(b.y-level)>0||a.y===b.y)continue
    const t=(level-a.y)/(b.y-a.y),x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
    const radius=r0+(r1-r0)*(i-1+t)/(line.length-1),run=Math.hypot(b.x-a.x,b.z-a.z),long=Math.min(2.2,Math.hypot(run,b.y-a.y)/Math.abs(b.y-a.y))
    const ux=run>1e-5?(b.x-a.x)/run:1,uz=run>1e-5?(b.z-a.z)/run:0
    const ring=Array.from({length:20},(_,k)=>{
      const c=radius*long*Math.cos(k*turn/20),s=radius*Math.sin(k*turn/20)
      return [z+uz*c+ux*s,x+ux*c-uz*s]
    })
    found.push({s:z,y:x,x,z,radius:radius*Math.sqrt(long),contours:[ring]})
  }
  return found
}

const tints={trunk:[.27,.235,.2],root:[.31,.245,.185],limb:[.24,.21,.18],aerial:[.4,.27,.17]}
export function woodGeometry(trees,sides=8){
  const position=[],normal=[],colour=[],uv=[],index=[]
  const side=new Vector3(),across=new Vector3(),along=new Vector3(),n=new Vector3()
  let serial=0
  for(const {tubes} of trees)for(const {line,r0,r1,kind} of tubes){
    const first=position.length/3,tint=tints[kind],salt=3.17*serial++
    let run=0
    for(let i=0;i<line.length;i++){
      along.subVectors(line[Math.min(i+1,line.length-1)],line[Math.max(i-1,0)]).normalize()
      // Carry the frame along the curve so that it cannot spin.
      if(i===0)side.crossVectors(along,Math.abs(along.y)>.9?new Vector3(1,0,0):up)
      side.addScaledVector(along,-side.dot(along)).normalize()
      across.crossVectors(along,side)
      if(i)run+=line[i].distanceTo(line[i-1])
      const f=i/(line.length-1),r=r0+(r1-r0)*f
      for(let k=0;k<=sides;k++){
        const a=(k%sides)*turn/sides
        n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(across,Math.sin(a))
        const knot=1+.16*(ridge(run*7+salt,k%sides+salt)-.5)
        const px=line[i].x+n.x*r*knot,py=line[i].y+n.y*r*knot,pz=line[i].z+n.z*r*knot
        position.push(px,py,pz);normal.push(n.x,n.y,n.z);uv.push(k/sides*.22+salt,run*.8)
        // High water leaves a band of algae, the daily tide a darker foot.
        const grain=ridge(px*9+py*13,pz*9+py*5),mark=py+.12*(grain-.5)
        const algae=1-smooth(.12,.27,mark),foot=1-smooth(.0,.09,mark)
        const light=(.62+.72*grain)*(1-.4*foot)
        colour.push(light*tint[0]*(1-.42*algae),light*tint[1]*(1-.2*algae),light*tint[2]*(1-.46*algae))
      }
    }
    const w=sides+1
    for(let i=0;i<line.length-1;i++)for(let k=0;k<sides;k++){
      const a=first+i*w+k,b=a+w
      index.push(a,a+1,b,b,a+1,b+1)
    }
    // Close the free end of a hanging root.
    if(kind==='aerial'){
      const tip=position.length/3,last=first+(line.length-1)*w,e=line.at(-1)
      position.push(e.x,e.y-.02,e.z);normal.push(0,-1,0);uv.push(salt,run*.8);colour.push(...tint)
      for(let k=0;k<sides;k++)index.push(last+k,last+k+1,tip)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(position,3))
  g.setAttribute('normal',new Float32BufferAttribute(normal,3))
  g.setAttribute('color',new Float32BufferAttribute(colour,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(index)
  return g
}

// A folded leaf of two long faces, pointed at both ends. +Y out of the leaf.
export function leafGeometry(){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute([-.5,0,0, -.12,.05,.2, .5,0,0, -.12,.05,-.2, .18,.03,.17, .18,.03,-.17, 0,0,0],3))
  g.setIndex([0,1,6, 1,4,6, 4,2,6, 2,5,6, 5,3,6, 3,0,6])
  g.computeVertexNormals()
  return g
}
