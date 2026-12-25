// Rock and snow of the mountains. The land mesh is coarse, so pixels decide
// where snow holds: on every face that is flat enough after the broken relief
// has been laid over the slope. One shader source for both renderers.
import {MeshStandardMaterial} from 'three'
import {shaderPair} from '../../src/offshore/dialect.js'

const bend=shaderPair(`
fn rockBend(n:vec3f,p:vec3f,foot:f32,TEX(tile))->vec4f{
  var w:vec3f=n*n;
  w=w*w;
  w=w/(w.x+w.y+w.z);
  var s:vec4f=vec4f(0.);
  if(w.z>.02){let a:vec4f=rockTile(p.xy,foot,TEXARG(tile));s=s+w.z*vec4f(a.x,a.y,0.,a.z);}
  if(w.x>.02){let a:vec4f=rockTile(p.zy+vec2f(31.,7.),foot,TEXARG(tile));s=s+w.x*vec4f(0.,a.y,a.x,a.z);}
  if(w.y>.02){let a:vec4f=rockTile(p.xz+vec2f(11.,53.),foot,TEXARG(tile));s=s+w.y*vec4f(a.x,0.,a.y,a.z);}
  return s;
}`,`
fn rockTile(q:vec2f,foot:f32,TEX(tile))->vec4f{
  let a:vec4f=SAMPLE(tile,q*.0052,log2(max(1.,2.7*foot)));
  let b:vec4f=SAMPLE(tile,q*.021+vec2f(.3,.6),log2(max(1.,10.8*foot)));
  let c:vec4f=SAMPLE(tile,q*.083+vec2f(.7,.1),log2(max(1.,42.5*foot)));
  let k:vec2f=vec2f(1.-smoothstep(.15,.6,foot),1.-smoothstep(.04,.18,foot));
  return vec4f(((a.xy-vec2f(.5))*1.15+(b.xy-vec2f(.5))*1.1*k.x+(c.xy-vec2f(.5))*.7*k.y)*6.,(a.w-.72)+.8*(b.w-.72)*k.x+.5*(c.w-.72)*k.y,0.);
}`)
// hold: how much snow the place keeps. Returns the colour and the snow share.
const face=shaderPair(`
fn rockFace(rock:vec3f,hold:f32,up:f32,flatUp:f32,open:f32)->vec4f{
  let lies:f32=hold*2.-1.+.62*(up-flatUp)+.30*open;
  let snow:f32=smoothstep(-.035,.035,lies);
  let deep:f32=smoothstep(0.,.45,lies);
  let stone:vec3f=rock*(.75+1.5*clamp(open+.35,0.,1.));
  return vec4f(mix(stone,mix(vec3f(.66,.75,.86),vec3f(.80,.87,.93),deep),snow),snow);
}`)

export async function createRock({gpu,tile,tone,relief}){
  if(gpu){
    const [{cameraViewMatrix,dFdx,dFdy,mix,positionWorld,sampler,texture,uv,vec4,wgslFn},{MeshStandardNodeMaterial}]=await Promise.all([import('three/tsl'),import('three/webgpu')])
    const material=new MeshStandardNodeMaterial({roughness:.93,metalness:0}),map=texture(tile),given=texture(relief,uv())
    const n=given.xyz.mul(2).sub(1).normalize().toVar(),p=positionWorld,foot=dFdx(p).length().max(dFdy(p).length()).mul(.5)
    const s=wgslFn(bend.wgsl)(n,p,foot,map,sampler(map)).toVar(),broken=n.sub(s.xyz).normalize().toVar()
    const c=wgslFn(face.wgsl)(texture(tone,uv()).rgb,given.a,broken.y,n.y,s.w).toVar()
    material.colorNode=c.rgb
    material.normalNode=cameraViewMatrix.mul(vec4(mix(broken,n.sub(s.xyz.mul(.22)).normalize(),c.a),0)).xyz.normalize()
    material.roughnessNode=mix(.93,.8,c.a)
    return material
  }
  const material=new MeshStandardMaterial({roughness:.93,metalness:0})
  material.defines={USE_UV:''}
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{tile:{value:tile},tone:{value:tone},relief:{value:relief}})
    shader.vertexShader='varying vec3 rockP;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n rockP=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader='varying vec3 rockP;uniform sampler2D tile,tone,relief;\n'+bend.glsl+'\n'+face.glsl+'\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
  vec4 rockG=texture2D(relief,vUv);vec3 rockN=normalize(rockG.xyz*2.-1.);
  vec4 rockS=rockBend(rockN,rockP,.5*max(length(dFdx(rockP)),length(dFdy(rockP))),tile);
  vec3 rockB=normalize(rockN-rockS.xyz);
  vec4 rockC=rockFace(texture2D(tone,vUv).rgb,rockG.a,rockB.y,rockN.y,rockS.w);
  diffuseColor.rgb=rockC.rgb;roughnessFactor=mix(.93,.8,rockC.a);
  normal=normalize((viewMatrix*vec4(mix(rockB,normalize(rockN-rockS.xyz*.22),rockC.a),0.)).xyz);`)
  }
  return material
}
