import {WATER_VERTEX_GLSL,KELVIN_WAKE_GLSL} from '../src/index.js'
import {common} from './cove.js'

const pressure=`
uniform vec4 craft;
uniform sampler2D waves;
`+KELVIN_WAKE_GLSL+`
float ripple(vec2 p){
 vec2 uv=p/32.+.5;
 float m=max(abs(uv.x-.5),abs(uv.y-.5));
 return texture2D(waves,uv).r*(1.-smoothstep(.42,.5,m));
}
uniform vec4 bursts[2];
// The stem shoulders the water aside in short bursts: a lip rises at the hull,
// leans out, runs aft and sinks within half a second.
float shoulder(vec2 l){
 vec4 b=l.x<0.?bursts[0]:bursts[1];
 float age=uTime-b.x;
 if(age<=0.||age>.6||abs(l.y+.6)>2.)return 0.;
 float fore=max(0.,-l.y),off=abs(l.x)-(.8-.13*fore*fore)-.5*age;
 float run=(l.y+1.15-2.4*age)/.55;
 return b.y*smoothstep(0.,.12,age)*(1.-smoothstep(.22,.6,age))*exp(-run*run-off*off*34.);
}
float hullWave(vec2 p){
 float b=p.y-craft.y,x=abs(p.x-craft.x);
 float bow=exp(-pow(abs(x-.38-.38*(b+2.)),2.)*5.-pow(abs(b+.68),2.)*.46);
 return sampleKelvinWake(p,craft.xy,craft.zw,1.56).x*.41+bow*.105+shoulder(p-craft.xy)*.24+ripple(p)*.78;
}`
export const vertex=WATER_VERTEX_GLSL.replace('void main()',pressure+'\nvoid main()').replace('disp.y += fbmH;','disp.y += fbmH; disp.y += hullWave(xz+disp.xz);')

const fog=`
uniform sampler2D substrate,depthMap;
uniform vec2 res;
uniform vec3 uShallowColor,uDeepColor;
uniform vec3 absorb;
uniform float silt,uClarity,uShaftStrength,uCausticsStrength,below;
uniform mat4 invView;
vec3 back(vec2 p,float d){
 vec4 wp=invView*vec4(p*2.-1.,d*2.-1.,1.);
 return wp.xyz/wp.w;
}
// Filtered by distance: detail below a pixel becomes its mean, not sparkle.
float soft(vec2 p){return texture2D(grain,(p+.5)/512.).r;}
// The same with round contours, for shapes that are cut out with a sharp edge.
float fold(vec2 p){
 vec2 i=floor(p),f=p-i;
 return textureGrad(grain,(i+f*f*(3.-2.*f)+.5)/512.,dFdx(p)/512.,dFdy(p)/512.).r;
}
vec3 fogWater(vec3 c,vec3 p,float s){
 vec3 ext=absorb*.5,glow=mix(vec3(.11,.35,.4),uShallowColor,.62);
 vec3 trans=exp(-s*ext);
 vec3 medium=mix(uDeepColor*.49,uShallowColor*.33,exp(-.095*s));
 vec3 dir=normalize(p-cameraPosition);
 float rays=pow(max(.0,dot(dir,uSunDir)),3.);
 vec2 o=(cameraPosition.xz-uSunDir.xz*cameraPosition.y)*.71;
 vec2 path=dir.xz-dir.y*uSunDir.xz;
 float columns=pow(smoothstep(.22,.9,noiseAt(vec2(atan(dir.z,dir.x)*17.6,uTime*.11))),1.7);
 float bands=.0;
 for(int k=0;k<6;k++){
  vec2 q=o+path*min(s,14.)*(.06+float(k)*.115);
  bands+=pow(noiseAt(q+uTime*.074),3.);
 }
 float shafts=pow(smoothstep(.22,.91,noiseAt(vec2((dir.x*4.+dir.y*1.72)/(.79+abs(dir.z)),.083*uTime)*vec2(4.,1.))),3.);
 return trans*c+glow*shafts*(.44+.56*rays)*smoothstep(.0,7.,s)*uShaftStrength+(1.-trans)*(medium+glow*.8*(.073+.25*rays)*(bands+.47*columns)*uShaftStrength);
}`
export const scenePlate=common+fog+`
void main(){
 vec2 uv=gl_FragCoord.xy/res;
 vec3 c=texture2D(substrate,uv).rgb;
 {
  vec3 p=back(uv,texture2D(depthMap,uv).x);
  // The sheet draws all water seen from above. What is open here is the dry
  // inside of the boat and the far rim, and neither lies under water.
  float wetPixel=max(below,smoothstep(.04,.31,-p.y)*smoothstep(0.,.2,below));
  if(wetPixel>.001)c=mix(c,fogWater(c,p,distance(cameraPosition,p)),wetPixel);
 }
 gl_FragColor=vec4(c,1.);
}`
export const surface=common+pressure+fog+`
varying vec3 vWorldPos,vNormal;
uniform sampler2D reflected;
uniform mat4 reflectionVP,projectionMatrix,hullInverse;
uniform float uFoamStrength,uWindSpeed;
uniform vec2 uFlowDir;
uniform float uFlowSpeed;
vec3 detail(vec2 p,float d){
 vec2 a=p*vec2(1.43,2.1)+vec2(.34,-.65)*uTime;
 vec2 b=mat2(.75,.66,-.66,.75)*p*vec2(5.,3.8)+vec2(-.73,.32)*uTime;
 vec2 grad=(texture2D(grain,a/512.).rg-.5)*.11+(texture2D(grain,b/512.).rg-.5)*.061;
 grad+=(texture2D(grain,p*.027+uTime*.005).rg-.5)*.032*(1.-smoothstep(8.,28.,d));
 float m=(.64+uWindSpeed*.095)*(1.-smoothstep(14.,110.,d)*.86);
 return vec3(grad.x,0.,grad.y)*m;
}
void main(){
 vec2 uv=gl_FragCoord.xy/res;
 float depth=texture2D(depthMap,uv).r;
 if(depth<gl_FragCoord.z)discard;
 vec3 p=vWorldPos, V=normalize(cameraPosition-p);
 if(hullInside((hullInverse*vec4(p,1.)).xyz)>-.008)discard;
 float d=distance(cameraPosition,p);
 vec2 q=p.xz-uTime*uFlowSpeed*uFlowDir;
 vec3 N=normalize(vNormal+detail(q,d));
 vec2 e=vec2(.074,0.);
 N=normalize(N+vec3(hullWave(p.xz-e)-hullWave(p.xz+e),0.,hullWave(p.xz-e.yx)-hullWave(p.xz+e.yx))/.148);
 vec3 bottom=back(uv,depth);
 vec3 R=reflect(-V,N);
 float incidence=clamp(abs(dot(N,V)),0.,1.);
 float fres=.032+.968*pow(1.-incidence,4.3);
 vec4 rc=reflectionVP*vec4(p.x,0.,p.z,1.);
 vec2 st=.5+.5*rc.xy/rc.w+vec2(N.x,N.z)*.088;
 float mask=smoothstep(.0,.036,min(min(st.x,st.y),min(1.-st.x,1.-st.y)));
 vec3 reflection=texture2D(reflected,clamp(st,.002,.998)).rgb;
 vec2 wake=sampleKelvinWake(p.xz,craft.xy,craft.zw,1.56);
 vec2 local=p.xz-craft.xy;
 float astern=local.y;
 float wash=exp(-.06*max(astern,0.))*smoothstep(.98,2.22,astern);
 // Folds of a half and a quarter metre, drawn out along the track, and one
 // finer layer which only frays their edges.
 vec2 w=q*vec2(1.,.6);
 float drift=soft(w*.8+9.);
 float mass=fold(w*2.1+drift*1.9)*.64+fold(w*4.6+drift*3.1+4.)*.36;
 float fray=fold(q*vec2(9.,5.5)+mass*5.)*.6+fold(q*vec2(23.,14.)+drift*9.)*.4;
 float froths=mass*.84+.08+(fray-.5)*.36;
 float shape=1.-smoothstep(.06,max(.11,.38+astern*.085),abs(local.x+.5*(drift-.5)));
 float sides=exp(-9.*pow(abs(abs(local.x)-.81-.15*astern),2.))*(1.-smoothstep(1.8,5.8,astern))*smoothstep(-2.,-.32,astern);
 float prop=smoothstep(.75,2.05,astern)*exp(-.095*astern);
 float aerated=1.1*sides+wake.y*.94+wash*(shape*.84+.16*prop);
 aerated+=1.5*shoulder(local);
 float airMass=clamp(aerated,0.,1.26);
 // Solid foam in the folds, and around it a thin skin with open holes.
 // Where hardly any air is left, not even the highest folds carry a skin.
 float rise=froths-.83+.49*min(airMass,1.)-.3*(1.-smoothstep(.08,.45,airMass));
 // Most edges are torn, some fade. The water lies still while the boat leaves,
 // so a hole keeps its place in it and opens with age, long side along the track.
 float age=smoothstep(.2,6.5,astern),px=fwidth(rise);
 float edge=max(px,mix(.075,.19,smoothstep(.5,.66,drift)));
 float hole=fold(q*vec2(5.2,2.)+drift*2.6)*.58+fold(q*vec2(2.2,.8)+mass*1.2+5.)*.42+(fray-.5)*.34;
 float shut=1.-smoothstep(0.,max(.11,fwidth(hole)),hole-mix(.64,.5,age));
 float foam=smoothstep(0.,edge,rise)*shut*smoothstep(.04,.5,airMass)*mix(1.,.72,age);
 // The mass is thick in places and lets the water through in others.
 foam*=mix(1.,smoothstep(.22,.6,fray*.55+mass*.45),.45);
 // Fresh breaks and torn rims are white, the mass between them is tinted.
 float lip=max((1.-smoothstep(.03,.14,rise))*(1.-.6*age),1.-smoothstep(-.6,1.1,astern));
 if(!gl_FrontFacing){
   vec3 through=refract(-V,-N,1.333);
   float tir=1.-smoothstep(.63,.687,incidence);
   vec3 sky=air(normalize(through+vec3(.0,.002,.0)));
   vec3 dark=mix(vec3(.007,.088,.115),reflection,mask*.48);
   vec3 c=mix(sky,dark,max(tir,fres));
   c+=vec3(.18,.31,.3)*pow(max(.0,1.-abs(incidence-.667)),48.);
   c=mix(c,mix(vec3(.50,.75,.73),uShallowColor*1.2,.5),foam*.66);
   c=fogWater(c,p,d);
   gl_FragColor=vec4(c,1.);return;
 }
 vec3 transmitted=refract(-V,N,.75019);
 float thickness=max(0.,p.y-bottom.y);
 vec3 entry=p+transmitted*min(4.5,thickness/max(.2,-transmitted.y));
 vec4 clip=projectionMatrix*viewMatrix*vec4(entry,1.);
 vec2 rb=.5+.5*clip.xy/clip.w;
 float inside=smoothstep(.0,.07,min(min(rb.x,1.-rb.x),min(rb.y,1.-rb.y)));
 rb=mix(uv,rb,.83*inside);
 float hit=texture2D(depthMap,rb).x;
 vec3 backPos=back(rb,hit);
 if(hit<=gl_FragCoord.z||backPos.y>p.y){rb=uv;backPos=bottom;}
 float s=min(38.,distance(p,backPos));
 vec3 bed=texture2D(substrate,rb).rgb;
 // Fine matter hangs in slow clouds: it veils the bed and catches the light.
 float cloud=silt*(.55+.9*soft(q*.31+drift*.5));
 vec3 opaque=exp(-s*(absorb+cloud*.34));
 vec3 deep=mix(uDeepColor*.46,uShallowColor*.32,exp(-.26*s));
 float lit=sunVisibility(p);
 deep+=lightTint*uShallowColor*cloud*.1;
 vec3 c=mix(deep,bed,opaque)*(.49+.51*lit);
 vec3 sky=mix(air(R),reflection,mask*.84);
 c=mix(c,sky,fres);
 // A broad glint contains the energy that falls below pixel scale.
 float broad=dot(normalize(V+uSunDir),N);
 float spec=pow(max(.0,broad),620.)*1.6+pow(max(.0,broad),2750.)*7.7;
 c+=lightTint*spec*(.27+fres)*lit;
 float shore=(1.-smoothstep(.0,.32,thickness))*smoothstep(.01,.07,thickness);
 // The bank foams in places, with bare water between them.
 foam=max(foam,smoothstep(.36,.6,froths)*smoothstep(.4,.62,drift)*shore*.8);
 float tone=fray*.45+mass*.3+soft(q*47.+fray*3.)*.25;
 vec3 froth=mix(mix(vec3(.2,.32,.3),vec3(.66,.7,.64),smoothstep(.3,.62,tone)),mix(vec3(1.),lightTint,.22)*1.08,lip*smoothstep(.2,.5,tone))*(.67+.33*lit);
 c=mix(c,froth,min(1.,foam*(.66+.48*uFoamStrength)));
 // Air below the surface: one broad pale body under the open foam.
 c=mix(c,(uShallowColor*.4+.06)*(.6+.4*lit),min(.5,aerated*.36)*(1.-foam));
 vec2 shade=local+vec2(.295,-1.24);
 float ao=1.-smoothstep(.5,1.5,length(shade/vec2(1.04,3.04)));
 c*=1.-.7*ao;
 c+=lightTint*foam*(.07+.3*pow(max(.0,dot(-V,uSunDir)),7.));
 gl_FragColor=vec4(mix(c,air(normalize(p-cameraPosition))*.8,smoothstep(46.,163.,d)),1.);
}`
export const screen='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
export const finish=`
uniform sampler2D hdr;uniform float below;varying vec2 vUv;
void main(){
 vec2 p=vUv-.5;vec3 c=texture2D(hdr,vUv).rgb;
 vec3 b=vec3(0.);
 for(int i=0;i<12;i++){
   float a=float(i)*2.39996;vec2 q=vUv+vec2(cos(a)*.56,sin(a))*(float(i)+1.)*.0024;
   b+=max(texture2D(hdr,q).rgb-1.,vec3(0.));
 }
 c+=b*.012;
 c*=1.11-.68*dot(p,p);c=mix(c,vec3(.003,.052,.084),below*.13);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
