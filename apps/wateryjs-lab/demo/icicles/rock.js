import {BufferAttribute,BufferGeometry,CatmullRomCurve3,Color,DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,Vector3} from 'three'
import {noise,ridge,sat,smooth} from '../seed.js'

// A bedded rock shelter, open towards +Z. One sheet runs from the snowy top
// over the lip, along the ceiling, down the back wall and out to the floor.
const profile=new CatmullRomCurve3([[4.1,-4.2],[3.8,-1.7],[3.5,-.4],[3.2,.22],[2.8,.46],[2.42,.5],[2.22,.36],[2.2,-.1],[2.16,-.95],[1.98,-1.55],[1.35,-1.9],
  [.7,-1.95],[.2,-1.75],[-.02,-1.2],[-.1,-.2],[-.16,1.2],[-.42,3.6]].map(([y,z])=>new Vector3(0,y,z)),false,'centripetal')
const half=5.4,columns=420,rows=270
const step=(x,w)=>{const i=Math.floor(x),f=x-i;return i+smooth(.5-w,.5+w,f)}
// Grain and pits of the stone. R is relief, GBA repeats it as tone.
export function grit(size=512){
  const data=new Uint8Array(4*size*size),n=(x,y,c)=>noise(x*c/size,y*c/size,c-1)
  for(let y=0,k=0;y<size;y++)for(let x=0;x<size;x++,k+=4){
    const body=.36*n(x,y,16)+.3*n(x+31,y,40)+.2*n(x,y+57,96)+.14*n(x+9,y+5,200)
    const v=Math.round(255*sat(.3+.78*body))
    data[k]=data[k+1]=data[k+2]=v;data[k+3]=255
  }
  const map=new DataTexture(data,size,size)
  map.wrapS=map.wrapT=RepeatWrapping;map.minFilter=LinearMipmapLinearFilter;map.magFilter=LinearFilter
  map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true
  return map
}
export function shelter(){
  // Rows crowd where the ice sits: on the lip and the ceiling behind it.
  const fine=profile.getSpacedPoints(1600),sum=[0]
  for(const p of fine)sum.push(sum.at(-1)+1+4*smooth(1.9,2.1,p.y)*smooth(3.5,3.2,p.y)*smooth(-1.3,-.8,p.z))
  const curve=[],along=[]
  for(let j=0,k=0;j<=rows;j++){
    while(k<1600&&sum[k+1]<j/rows*sum[1601])k++
    curve.push(fine[k]);along.push(k/1600)
  }
  let position=new Float32Array((rows+1)*(columns+1)*3),index=[],uv=[]
  const arc=profile.getLength()
  const p=new Vector3(),side=new Vector3()
  for(let j=0,o=0;j<=rows;j++){
    const at=curve[j];side.subVectors(curve[Math.min(rows,j+1)],curve[Math.max(0,j-1)]).normalize()
    for(let i=0;i<=columns;i++,o+=3){
      const x=half*(2*i/columns-1),y=at.y,z=at.z
      const solid=smooth(-.05,.25,y),front=smooth(-1.2,.2,z)
      // Broad buttresses with steep flanks, then tilted beds, then the grain.
      const block=step(1.15*x+1.2*noise(x*.6+9,y*.5+3),.36),jut=(noise(block*3.7+.5,2.5)-.5)
      const bed=step((y+.12*x*.4+.1*noise(x*1.1,z+20))*5.2,.38)
      const ledge=(noise(bed*5.1+.5,7.5)-.5)*.2+(noise(bed*2.3+.5,x*.8+40)-.5)*.13
      const grain=.075*(ridge(x*2.1+30,(y+z)*2.6)-.5)+.012*(noise(x*13,(y-z)*15)-.5)
      const out=solid*((ledge+grain)*(.4+.6*front)*smooth(half,half*.8,Math.abs(x))+.55*jut*front)
      p.set(x,y+solid*(.3*jut*front*smooth(2.9,2.3,y)+.09*(noise(x*2.4,z*2+60)-.5))+(1-solid)*.1*(ridge(x*.5,z*.5+9)-.5),z)
      p.y+=-side.z*-out*.55;p.z+=out*(.35+Math.abs(side.y)*.65)
      // Snow drifts round the top and lies on the floor outside.
      uv.push(x/1.3,along[j]*arc/1.3)
      position.set([p.x,p.y,p.z],o)
      if(i<columns&&j<rows){const a=j*(columns+1)+i,b=a+columns+1;index.push(a,b,a+1,b,b+1,a+1)}
    }
  }
  // Steep beds fold the sheet over itself. Worn stone has no such creases.
  const w=columns+1
  const blur=(data,lines,step,count,reach)=>{
    const out=new Float32Array(data.length)
    for(let k=0;k<w*lines;k++){
      const at=step===1?k%w:k/w|0,a=Math.min(reach,at,count-1-at)
      for(let q=-a;q<=a;q++)for(let e=0;e<3;e++)out[3*k+e]+=data[3*(k+q*step)+e]/(2*a+1)
    }
    return out
  }
  for(let i=0;i<2;i++)position=blur(blur(position,rows+1,1,w,2),rows+1,w,rows+1,2)
  const geo=new BufferGeometry()
  geo.setAttribute('position',new BufferAttribute(position,3));geo.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2));geo.setIndex(index);geo.computeVertexNormals()
  const normal=geo.attributes.normal,color=new Float32Array(position.length),tone=new Color()
  for(let k=0;k<position.length;k+=3){
    const [x,y,z]=position.subarray(k),up=normal.array[k+1]
    const n=ridge(x*1.7+3,(y+z)*1.9+5),bed=noise(2.5,(y+.05*x)*9+30),fleck=noise(x*31,(y-z)*33)
    const l=.1+.17*n+.12*bed+.03*fleck
    tone.setRGB(l*.74,l*.92,l*1.26)
    // Damp streaks under the lip where water keeps running.
    tone.multiplyScalar(1-.4*smooth(.5,.8,noise(x*3.1+.6*noise(y*4,x*5),11))*smooth(.2,.9,y)*smooth(2.6,2.2,y))
    const snow=smooth(.5,.72,up+.45*(ridge(x*2.3,z*2.3+80)-.5))*(y>1?0:smooth(-1.7,-.2,z+.7*(noise(x*1.3,z*1.3)-.5)))
    const s=1.4+.06*fleck
    color[k]=tone.r+(s-tone.r)*snow;color[k+1]=tone.g+(s*1.01-tone.g)*snow;color[k+2]=tone.b+(s*1.04-tone.b)*snow
  }
  geo.setAttribute('color',new BufferAttribute(color,3))
  const row=(lo,hi,pick)=>{
    const out=[]
    for(let i=8;i<=columns-8;i++){
      let best=null
      for(let j=0;j<=rows;j++){
        const o=3*(j*(columns+1)+i),c=curve[j]
        if(c.z<lo||c.z>hi||c.y<1.6||c.y>2.6)continue
        const q=position.subarray(o,o+3)
        if(!best||pick(q,best)<0)best=q
      }
      out.push([...best])
    }
    return out
  }
  // Pull the roots back under the stone, then find its height right there.
  const under=(x,z)=>{
    const i=Math.round((x+half)/(2*half)*columns)
    let y=2.2
    for(let j=1;j<=rows;j++){
      const a=3*((j-1)*(columns+1)+i),b=a+3*(columns+1)
      if(curve[j].y>1.7&&position[a+2]>z&&position[b+2]<=z)return position[a+1]+(position[b+1]-position[a+1])*(position[a+2]-z)/(position[a+2]-position[b+2])
    }
    return y
  }
  const raw=row(.1,.6,(a,b)=>a[1]-b[1]),calm=k=>i=>{
    let s=0,n=0
    for(let j=Math.max(0,i-k);j<=Math.min(raw.length-1,i+k);j++){s+=raw[j][2];n++}
    return s/n
  }
  const hang=(shift,k)=>raw.map(([x],i)=>{const z=calm(k)(i)-shift;return [x,under(x,z),z]})
  const lipRow=hang(.03,7)
  const level=raw.map((p,i)=>{let s=0,n=0;for(let j=Math.max(0,i-9);j<=Math.min(raw.length-1,i+9);j++){s+=lipRow[j][1];n++}return s/n})
  geo.clearGroups();const cut=6*columns*curve.findIndex((c,j)=>j>rows/2&&c.y<0)
  geo.addGroup(0,cut,0);geo.addGroup(cut,index.length-cut,1)
  // Snow fills the joints of the stone: the top once more, much smoother.
  const tops=curve.findIndex((p,j)=>j>20&&p.y<3)
  let soft=position.slice(0,3*w*(tops+1))
  for(let i=0;i<3;i++)soft=blur(blur(soft,tops+1,1,w,6),tops+1,w,tops+1,3)
  const mantle=new BufferGeometry()
  mantle.setAttribute('position',new BufferAttribute(soft,3));mantle.setIndex(index.slice(0,6*columns*tops));mantle.computeVertexNormals()
  // Height of the ground, from the nearest vertex of the lower sheet.
  const ground=(x,z)=>{
    const i=Math.round((x+half)/(2*half)*columns)
    let y=0,near=Infinity
    for(let j=rows>>1;j<=rows;j++){
      const o=3*(j*w+i),d=Math.abs(position[o+2]-z)
      if(curve[j].y<.3&&d<near){near=d;y=position[o+1]}
    }
    return y
  }
  return {geometry:geo,mantle,ground,lip:lipRow,ceiling:hang(.72,12),
    // A calm version of the edge, for the glaze.
    lipAt(x){
      const i=Math.max(0,Math.min(raw.length-1.001,(x-raw[0][0])/(raw[1][0]-raw[0][0]))),k=Math.floor(i),f=i-k
      return [level[k]+(level[k+1]-level[k])*f,calm(9)(k)]
    }}
}
