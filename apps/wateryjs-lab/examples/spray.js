import * as T from 'three'

// Now and then the stem lifts a short foam lip at a bow shoulder, which the
// water surface itself draws (light.js, shoulder). A few drops leave it on the
// same beat. All of it is closed-form in time, so a seek shows the same water.
const PERIOD=1.6,G=9.81
const hash=(k,n)=>{const x=Math.sin(k*127.1+n*311.7)*43758.5453;return x-Math.floor(x)}
/** Start and strength of the latest burst on a side (0 port, 1 starboard). */
export function burst(t,side,out=new T.Vector4()){
 const off=side*.57-1.1,k=Math.floor((t-off)/PERIOD),h=n=>hash(k+side*57,n)
 return out.set(off+k*PERIOD+.7*h(1),.85+.3*h(2),0,0)
}
const hull=`
uniform float uTime,lift;
uniform vec4 bursts[2];
// A point in boat axes (starboard, up from the water, aft) at time t.
vec3 aboard(vec3 q,float t){
 float yaw=.104*cos(.36*t);
 return vec3(1.2*sin(.36*t)+q.x-yaw*q.z,lift+q.y,14.-4.05*t+q.z+yaw*q.x);
}`
export function bowSpray(uniforms,form){
 uniforms.bursts={value:[new T.Vector4(),new T.Vector4()]}
 uniforms.lift={value:0}
 const station=u=>1.72-1.5*u,breadth=s=>form.halfWidthAt(s,.14)
 const hidden='if(texture2D(depthMap,gl_FragCoord.xy/res).r<gl_FragCoord.z)discard;'
 const drop=[],dropAt=[]
 for(const way of [-1,1])for(let i=0;i<6;i++){
  const u=.2+.5*(i+hash(i,way+5))/6,s=station(u)
  drop.push(u,hash(i,way+9),way);dropAt.push(way*(breadth(s)+.24),form.centre+.4-s,.012+.013*hash(i,way+3))
 }
 const d=new T.BufferGeometry()
 d.setAttribute('position',new T.Float32BufferAttribute(drop,3));d.setAttribute('root',new T.Float32BufferAttribute(dropAt,3))
 const drops=new T.Points(d,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:hull+`uniform vec2 res;attribute vec3 root;varying float a;void main(){
   float way=position.z;vec4 b=bursts[int(way*.5+.5)];
   float left=b.x+.04+position.x*.2,age=max(0.,uTime-left),up=(1.3+.8*position.y)*b.y;
   // Thrown from the lip, then left behind by the boat.
   vec3 p=aboard(vec3(root.x,.16*b.y,root.y),min(left,uTime));
   p+=vec3(way*(1.+.8*position.y),up,-1.6)*age-vec3(0.,${G/2},0.)*age*age;
   vec4 eye=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;
   float px=root.z*projectionMatrix[1][1]*res.y/-eye.z;
   gl_PointSize=clamp(px,2.,9.);
   a=step(left,uTime)*smoothstep(0.,.05,age)*(1.-smoothstep(.24,.42,age))*smoothstep(.7,2.,px);}`,
  fragmentShader:`uniform sampler2D depthMap;uniform vec2 res;varying float a;void main(){
   ${hidden}
   gl_FragColor=vec4(vec3(.84,.92,.89),a*.8*(1.-smoothstep(.3,.5,length(gl_PointCoord-.5))));}`}))
 drops.frustumCulled=false
 return {drops,update(t,lift){
  for(const s of [0,1])burst(t,s,uniforms.bursts.value[s])
  uniforms.lift.value=lift
 }}
}
