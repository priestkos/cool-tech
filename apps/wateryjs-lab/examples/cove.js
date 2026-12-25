import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {conifers} from './conifers.js'
import {piece} from '../demo/land/piece.js'
import {mulberry,valueNoise} from '../src/skiff/waves.js'
const {abs,pow,cos,sin,max,min}=Math
const n=(x,z)=>valueNoise(x,z,76)
export function bed(x,z){
 const s=abs(x+1.6*sin(.12*z))-7-2.0*sin(.18*z)-max(-z-30,0)*.64
 const shelf=2.2*n(.15*x,.15*z)+.92*n(.41*x,.41*z)+.36*n(x,z)
 const channel=1.86*Math.exp(-((x/5.3)**2)-(((z+18)/11)**4))
 return -channel+max(-4.3,min(2.5+.11*abs(x),s*.46-1.6))+shelf-.38+sin(x*4.6+z*2.7+n(x*.53,z*.45))*.043
}
export function grain(seed){
 const random=mulberry(seed),N=512,a=new Uint8Array(N*N*4)
 const grid=[]
 for(let i=0;i<256;i++)grid.push([random()*.72,random()*.72])
 for(let i=0;i<N*N;i++){
  const u=(i%N)/N,v=Math.floor(i/N)/N
  const x=16*u+.4*sin(37.699*v+.47*cos(25.133*u)),z=16*v+.39*cos(31.4159*u+sin(25.133*v))
  let near=9,far=9
  for(let j=Math.floor(z)-1;j<=Math.floor(z)+1;j++)for(let k=Math.floor(x)-1;k<=Math.floor(x)+1;k++){
   const p=grid[(j&15)*16+(k&15)],d=(k+p[0]-x)**2+(j+p[1]-z)**2
   if(d<near){far=near;near=d}else if(d<far)far=d
  }
  a[i*4]=random()*256;a[i*4+1]=random()*256
  a[i*4+2]=255*Math.exp(-17*(Math.sqrt(far)-Math.sqrt(near)))
  a[i*4+3]=255*random()
 }
 const t=new T.DataTexture(a,N,N)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.generateMipmaps=true;t.needsUpdate=true
 return t
}
export const common=`
uniform float uTime,wet,glacier,dusk;
uniform vec3 uSunDir,lightTint;
uniform sampler2D grain,occlusion;
uniform mat4 shadowVP;
float sunVisibility(vec3 p){
 vec4 proj=shadowVP*vec4(p,1.);
 vec3 sc=proj.xyz*.5+.5;
 if(sc.x<=0.||sc.x>=1.||sc.y<=0.||sc.y>=1.)return 1.;
 float light=0.;
 // Nine whole texels, the outer ones weighted by where p lies between them.
 // Without the weights a low sun draws the texel grid as steps on the water.
 vec2 at=sc.xy*3072.-.5,f=fract(at),base=(floor(at)+.5)/3072.;
 for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){
   vec2 w=vec2(a<0?1.-f.x:a>0?f.x:1.,b<0?1.-f.y:b>0?f.y:1.);
   light+=w.x*w.y*smoothstep(-.00085,.00085,textureLod(occlusion,base+vec2(float(a),float(b))/3072.,0.).r-sc.z+.00069);
 }
 return mix(1.,light/4.,smoothstep(.0,.08,min(min(sc.x,1.-sc.x),min(sc.y,1.-sc.y))));
}
float noiseAt(vec2 p){return texture2D(grain,(p+.5)/512.,-9.).r;}
float fractal(vec2 p){return noiseAt(p)*.49+noiseAt(p*2.07)*.28+noiseAt(p*4.15)*.15+noiseAt(p*8.34)*.08;}
vec3 air(vec3 d){
 float a=max(.0,d.y),sun=max(dot(d,uSunDir),0.);
 float gold=.91-smoothstep(.07,.53,uSunDir.y)*.86;
 vec3 c=mix(mix(vec3(.57,.82,1.05),vec3(1.,.575,.26),gold),vec3(.056,.185,.285),smoothstep(.0,.68,a));
 c=mix(c,mix(vec3(1.2,.36,.4),vec3(.13,.08,.38),smoothstep(.0,.46,a)),dusk);
 vec2 q=d.xz/(a+.086)*vec2(.8,2.4)+uTime*.008;
 float cloud=smoothstep(.42,.78,fractal(q+2.1*fractal(q*.6)))*smoothstep(.01,.13,a);
 c=mix(c,mix(vec3(.44,.55,.69),vec3(1.,.78,.53),gold)*(.65+.9*sun),cloud*.78*(1.-dusk));
 c=mix(c,vec3(1.02,.5,.56)*(.5+.8*sun),cloud*.62*dusk);
 c+=lightTint*(pow(sun,9.)*.36+pow(sun,96.)*.65+pow(sun,830.)*2.1+smoothstep(.99989,.99995,sun)*16.);
 return c;
}
float caustic(vec2 p){
 vec2 a=p*.112+vec2(.003,-.002)*uTime;
 vec2 r=vec2(.0,.009)*(noiseAt(p*.62+uTime*.1)-.5);
 float l=texture2D(grain,a+r).b,h=texture2D(grain,mat2(.81,.59,-.59,.81)*a*1.24-r).b;
 return (l+h+.72*l*h);
}
vec3 fogLight(vec3 c,vec3 p){
 vec3 v=p-cameraPosition;
 float d=length(v);
 vec3 haze=air(normalize(v+vec3(0.,-.03,0.)));
 return mix(c,min(haze,vec3(1.3,1.,.81)),1.-exp(-d*(.0032+.004*exp(-abs(p.y)*.36))));
}`
export function landscape(scene,uniforms,seed){
 const rand=mulberry(seed),rocks=[]
 const sky=new T.Mesh(new T.SphereGeometry(480,44,24),new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
  fragmentShader:common+`varying vec3 ray;void main(){gl_FragColor=vec4(air(normalize(ray)),1.);}`}))
 sky.frustumCulled=false;sky.renderOrder=-5;scene.add(sky)
 const stone=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:`varying vec3 p,N;void main(){p=position;N=normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader:common+`
  varying vec3 p,N; uniform float mirror;
  void main(){
   if(mirror>.5&&p.y<-.01||mirror<-.5&&p.y>.0)discard;
   vec2 q=p.xz+vec2(.43,1.26)*p.y;
   float m=fractal(q*.78), grainy=fractal(q*10.),micro=texture2D(grain,q*.127).a;
   float seam=smoothstep(.47,.52,abs(fract(p.y*1.75+p.x*.18+p.z*.06+grainy*.21+m*.6)-.5));
   vec3 norm=normalize(N+vec3(grainy-.5,0.,m-.5)*.51);
   float lit=sunVisibility(p);
   float lux=max(dot(norm,normalize(uSunDir+vec3(.18,.28,0.))),0.)*lit;
   float under=smoothstep(.02,-.3,p.y),down=max(0.,-p.y);
   float sand=under*smoothstep(.5,.92,N.y+(grainy-.5)*.2);
   float moss=smoothstep(.15,2.4,p.y)*smoothstep(.16,.88,norm.y)*smoothstep(.31,.6,m);
   vec3 base=mix(vec3(.04,.04,.039),vec3(.24,.205,.157),m);
   base=mix(base,vec3(.13,.144,.05),moss);
   base=mix(base,base*vec3(.8,.96,1.12),dusk*(1.-under));
   base*=.19+.93*grainy+.45*micro-.26*seam;
   // Below the line the stone is warm and the sand lies in broad fields of
   // ochre and olive weed. Their detail goes before their colour does.
   float field=noiseAt(q*.21+m*.35)*.62+noiseAt(q*.46+7.)*.38,fine=1.-smoothstep(.5,2.4,down);
   base=mix(base,mix(vec3(.2,.165,.115),base*vec3(1.35,1.16,.86),.3+.5*fine),under);
   vec3 floorTone=mix(vec3(.5,.375,.205),vec3(.185,.195,.085),smoothstep(.44,.6,field));
   floorTone=mix(floorTone,mix(vec3(.66,.56,.44),vec3(.4,.43,.4),smoothstep(.44,.6,field)),dusk);
   base=mix(base,floorTone*mix(.86,.5+.5*m+.24*micro,fine*.8+.1),sand);
   base=mix(base,vec3(.73,.84,.91),glacier*smoothstep(.26,.66,p.y)*smoothstep(.52,.9,N.y+grainy*.19));
   base*=1.-.52*wet*(1.-smoothstep(.06,.43,p.y+.13*(m-.5)))*smoothstep(-.69,.0,p.y);
   float occl=.78+.22*smoothstep(-.4,.74,N.y);
   // The bed sees the golden sky through the surface, not the blue zenith.
   vec3 ambient=mix(vec3(.18,.264,.344),lightTint*.2+vec3(.12,.13,.1),under);
   vec3 c=base*(ambient*occl+lightTint*(2.14*lux+.081));
   if(p.y<0.)c*=1.+caustic(q+uSunDir.xz*p.y*.41)*lightTint*.72*(.3+.7*lit)*smoothstep(.0,.4,down)*exp(-.55*down);
   gl_FragColor=vec4(fogLight(c,p),1.);
  }`})
 function add(g){g.computeVertexNormals();g.deleteAttribute('uv');const m=new T.Mesh(g,stone);scene.add(m)}
 const ground=new T.PlaneGeometry(112,164,326,419).rotateX(-Math.PI/2).translate(0,0,-18)
 const pt=ground.attributes.position
 for(let i=0;i<pt.count;i++){const x=pt.getX(i),z=pt.getZ(i);pt.setY(i,bed(x,z))}
 add(ground)
 const trees=[]
 function rock(x,y,z,w,h,d,segments){
   const b=piece({id:rocks.length+1,seed:seed+rocks.length,rock:'sandstone',kind:'field',size:[w,h,d],age:.68,weathering:.63,segments})
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(b.positions,3));g.setIndex(new T.BufferAttribute(b.indices,1))
   g.rotateY(rand()*Math.PI).rotateZ(.06+rand()*.16).translate(x,y,z)
   rocks.push(g)
 }
 for(let i=0;i<148;i++){
  const z=24-rand()*91,side=rand()<.5?1:-1,x=side*(8+rand()**1.8*23+max(-z-30,0)*.71)
  const size=1.3+6*rand()**2+max(0,abs(x)-12)*.15,h=size*(.72+rand()*.83)
  const y=bed(x,z)
  rock(x,y-.15,z,size*1.43,h,size*1.24,abs(x)<15?16:8)
  if(y>0)for(let k=0;k<8;k++)trees.push([x+(rand()-.5)*size*2,y-.3,z+(rand()-.5)*size*2,2+rand()*5.1])
 }
 for(let i=0;i<113;i++){
   const x=(rand()-.5)*18,z=19-rand()*68,w=.13+rand()**3*1.8
   rock(x,bed(x,z),z,w*1.43,w*.73,w,8)
 }
 const fragments=mergeGeometries(rocks);add(fragments);for(const g of rocks)g.dispose()
 uniforms.fir={value:conifers()}
 const pine=new T.InstancedMesh(new T.PlaneGeometry(1,1).translate(0,.5,0),new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:`varying vec3 p;varying vec2 v;varying vec2 shade;
 void main(){
  vec3 root=instanceMatrix[3].xyz;
  vec3 tangent=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
  p=root+tangent*instanceMatrix[0][0]*position.x+vec3(0.,position.y*instanceMatrix[1][1],0.);
  v=vec2((uv.x+mod(float(gl_InstanceID),8.))/8.,uv.y);
  shade=vec2(uv.y,fract(float(gl_InstanceID)*.7548));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:common+`uniform sampler2D fir;varying vec3 p;varying vec2 v,shade;
 void main(){
  vec4 leaf=texture2D(fir,v);if(leaf.a<.36)discard;
  float sun=pow(max(0.,shade.x-.09+.12*shade.y),2.1)*sunVisibility(p);
  vec3 c=mix(vec3(.006,.015,.014),vec3(.051,.081,.04),leaf.r*shade.x);
  c+=mix(vec3(.25,.25,.036),vec3(.34,.45,.52),glacier)*sun*pow(leaf.r,3.);
  gl_FragColor=vec4(fogLight(c,p),1.);
 }`}),trees.length)
 const tmp=new T.Object3D()
 let size=0
 for(const [x,,z,h] of trees){
   const y=bed(x,z)
   if(y<.62)continue
   tmp.position.set(x,y-h*.09,z)
   tmp.scale.set(h*(.5+.24*rand()),h*1.2,1);tmp.updateMatrix()
   pine.setMatrixAt(size++,tmp.matrix)
 }
 pine.count=size
 scene.add(pine)
 // A receding skyline on both sides of the opening.
 for(let k=0;k<3;k++){
  const ridge=new T.PlaneGeometry(1,1,680,27),v=ridge.attributes.position
  for(let i=0;i<v.count;i++){
   const a=v.getX(i)*6.284,r=v.getY(i)+.5
   const d=95+47*k+r*31+12*n(a*14,9*r)
   const y=(8+40*n(a*6,7+k)+10*n(a*27,1+k)+6*n(a*68,r*7)+4*n(a*144,17))*(1-.88*Math.exp(-a*a*8))*(.8+.31*k)
   v.setXYZ(i,sin(a)*d,y*r-5,-cos(a)*d)
  }
  add(ridge)
 }
 return pine
}
