import { BufferGeometry, Float32BufferAttribute, FrontSide, Vector4 } from 'three'
import { acquireFlow } from '../src/field.js'
import { makeMaterial } from '../src/shader.js'
import { clamp,periodic,smooth,TAU } from '../src/math.js'

// The chamber is a single, closed-at-the-crown radial surface. Columnar
// basalt ribs, ledges and roof folds share a continuous angular field.
// The bottom ring extends below the bed, even at the lowest shelf.
function shell(seed,quality) {
  const N=quality==='high'?424:quality==='balanced'?308:190
  const M=quality==='high'?148:quality==='balanced'?100:66
  const pos=[],ink=[],ix=[],noise=periodic(128,seed+718)
  for(let j=0;j<M;j++){
    const f=j/M
    for(let i=0;i<N;i++){
      const a=i/N*TAU,x=Math.sin(a),z=Math.cos(a)
      const chamber=smooth(.12,.79,Math.cos(a-.52))
      const macro=noise(x*3+17,z*3)
      const bend=noise(x*4.77+f*1.78,z*4.77+f*1.16)
      const bed=noise(x*3.86,f*13+z*2.39)
      // Broad vertical joints break into short offset ledges. The cap
      // varies radially, with a monotonic rise through every profile.
      const turn=a*35/TAU+macro*1.08+.149*bend+.17*bed
      const ribs=Math.min(1,Math.abs((turn%1)-.5)*3.16)
      const relief=noise(x*11+f*7,z*11+f*3)+.36*noise(x*32+4*f,z*32+29*f)
      const lip=smooth(.369,.54,f)*(1-smooth(.62,.85,f))*(.33+.67*macro)
      const ledge=Math.min(1,1.9*Math.abs(2*bed-1),.247+relief)
      const radius=7.78+3.46*chamber+1.83*macro+2.17*bend+.639*Math.sin(a*7+.471*f)
        -1.02*ribs-.863*relief-.48*ledge-1.756*lip
      const ceiling=smooth(.577,.975,f)
      const d=Math.max(4.44,radius)*(1-f**6)
      const y=-2.7+14.49*f-.313*macro-.101*ribs+.19*relief-.43*lip
      pos.push(x*d,y,z*d)
      ink.push(clamp(.31+.423*ribs+.166*ledge+.23*bend),chamber,ceiling)
      const k=j*N+i,b=j*N+(i+1)%N
      if(j>0)ix.push(k-N,k,b-N,b-N,k,b)
    }
  }
  const cap=pos.length/3
  pos.push(0,12,0);ink.push(.31,0,1)
  for(let i=0;i<N;i++)ix.push((M-1)*N+i,cap,(M-1)*N+(i+1)%N)
  const g=new BufferGeometry()
  g.setIndex(ix)
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('stone',new Float32BufferAttribute(ink,3))
  g.computeVertexNormals()
  return g
}

const body=`
  vec3 p=localPos.xyz;
  // Cut away the camera-side wall when the orbit passes outside the cave.
  if(dot(p-vec3(.0,.6,.0),normalize(fyHeat.yzw))>3.32){discard;}
  vec4 a=fieldAt(p*.097,0.0)-vec4(.5);
  vec4 b=fieldAt(p*.36+a.yzx*.17,0.0)-vec4(.5);
  vec4 c=fieldAt(p*1.27+b.xyz*.119,0.0)-vec4(.5);
  vec4 d=fieldAt(p*5.56+c.xyz*.238,0.0)-vec4(.5);
  float fault=abs(a.g+.48*b.x+.164*c.z+.037*d.y);
  float plate=smoothstep(.018,.161,fault);
  vec3 n=normalize(detail.xyz+.44*b.xzy+.787*c.xyx+.417*d.zxy);
  float mask=clamp(.646+a.z*.665+b.y*.456+c.w*.291+d.x*.296,.12,1.0)*localPos.w*(.447+.553*plate);
  vec3 inward=normalize(vec3(.64,.31,-.34)-p);
  float facing=max(.0,dot(n,inward));
  float falloff=1.0-smoothstep(3.127,11.38,length(p*vec3(1.0,1.364,1.0)));
  float warmth=fyHeat.x*(.08+facing*.92)*(.032+.968*falloff)*mask;
  vec3 side=normalize(vec3(-.72,.383,-.41));
  vec3 slate=(vec3(.009,.011,.022)+vec3(.052,.059,.084)*max(.0,dot(n,side)))*mask;
  vec3 reflected=vec3(.24,.031,.006)*warmth;
  vec3 air=vec3(.011,.003,.004)*fyHeat.x*smoothstep(4.0,15.0,length(p))*(1.0-detail.w);
  return vec4(slate+reflected+air,1.0);
`
export async function chamber(kit,renderer,quality,seed){
  const field=acquireFlow()
  kit.own({dispose:field.release})
  const fyHeat=new Vector4(1,0,0,0)
  const material=await makeMaterial({
    renderer,name:'fyChamber',field:field.map,uniforms:{fyHeat},body,
    options:{transparent:false,depthWrite:true,side:FrontSide},
    glVertex:`attribute vec3 stone;
    void main(){
      vLocal=vec4(position,stone.x);
      vDetail=vec4(normal,stone.z);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    nodeVertex:({attribute,vec4,positionGeometry})=>{
      const value=attribute('stone','vec3')
      return {point:vec4(positionGeometry,value.x),detail:vec4(attribute('normal','vec3'),value.z)}
    }
  })
  kit.mesh(kit.object,shell(seed,quality),kit.own(material))
  return (time,eye,power,palette,draft,drive)=>{
    const {x,y,z}=eye.position
    fyHeat.set(power*drive*(.953+.037*Math.sin(time*1.57)+.021*Math.sin(time*4.74)),x,y,z)
  }
}
