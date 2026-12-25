// The fast-water relief follows the solved stream velocities. The same
// bounded polynomial drives CPU height queries in rapids.js. All other
// profiles supply the already displaced interface.
export const displacement = /* glsl */`
float waGridHash(vec2 p){
  vec2 q=p-floor(p/vec2(127.,113.))*vec2(127.,113.);
  float s=17.*q.x+43.*q.y+7.*q.x*q.y;
  float k=s-251.*floor(s/251.);
  float v=k*(k+31.);
  return (v-257.*floor(v/257.))/128.-1.;
}
float waGridBand(vec2 p){
  vec2 q=floor(p);
  vec2 f=smoothstep(vec2(.0),vec2(1.),fract(p));
  float a=mix(waGridHash(q),waGridHash(q+vec2(1.,.0)),f.x);
  float b=mix(waGridHash(q+vec2(.0,1.)),waGridHash(q+vec2(1.)),f.x);
  return mix(a,b,f.y);
}
// Calm water has wider folds and next to no fine octave.
float waGridFroth(vec2 p,float calm){
  vec2 q=p*(1.-.36*calm);
  float fine=.33-.23*calm;
  return (1.-fine)*waGridBand(3.86*q+vec2(.91*q.y,-.91*q.x))+fine*waGridBand(8.34*q+vec2(-3.32*q.y,3.32*q.x));
}
// Water climbs a stone in .2 s and drains off it in .8 s, then rests.
// The beat wanders along the contour, so no two sides rise together.
float waGridLap(vec2 p,float seconds){
  float at=seconds/1.55+.9*waGridBand(1.7*p);
  float n=floor(at);
  float f=at-n;
  float size=.5+.5*fract((n-128.*floor(n/128.))*.7548777);
  return size*smoothstep(.0,.13,f)*(1.-smoothstep(.13,.66,f));
}
// One of three samples drifting a third of a cycle apart. Raised cosines
// keep the sum and the energy of their weights constant. Two samples would
// beat twice per cycle. Each pass reads a fresh piece, so nothing loops.
float waGridParcel(vec2 p,vec2 flow,float fresh,float clock,float i,float calm){
  float at=clock+i*.33333333;
  float age=fract(at);
  float n=floor(at);
  float id=3.*(n-128.*floor(n/128.))+i;
  vec2 q=p-flow*((age-.5)*.81)+fresh*(fract(id*vec2(.7548777,.5698403))-vec2(.5));
  return waGridFroth(q,calm)*(1.-cos(6.2831853*age));
}
vec4 waDisplace(vec4 p,vec4 a,vec4 clockData,vec4 shape){
  if(clockData.w>.5)return p;
  float at=clockData.x/.81;
  float s=dot(a.xy,a.xy);
  float fresh=.9*(1.-exp(-8.*s));
  float grain=waGridParcel(p.xz,a.xy,fresh,at,.0,shape.x)+waGridParcel(p.xz,a.xy,fresh,at,1.,shape.x)+waGridParcel(p.xz,a.xy,fresh,at,2.,shape.x);
  grain*=.33333333/sqrt(.5+.5*exp(-10.5*s));
  // A negative amplitude marks the contact with a stone: no relief there,
  // the water only climbs and drains.
  float relief=max(.0,a.w);
  float y=p.y+a.z+relief*(grain+.43*grain*grain-.038);
  if(a.w<.0)y-=a.w*waGridLap(p.xz,clockData.x);
  float air=clamp(p.w*(.88+.77*grain)+max(.0,grain-.29)*relief*3.1,.0,1.);
  return vec4(p.x,y,p.z,air);
}
`

export const gridVertex=/* glsl */`
uniform highp sampler2D profileMap;
uniform vec4 clockData;
uniform vec4 shape;
varying vec3 sheetNormal;
varying vec3 sheetFilm;
varying vec3 sheetView;
${displacement}
vec4 readGrid(ivec2 cell,bool lower){
  ivec2 origin=clamp(cell,ivec2(0,lower?int(shape.w):0),ivec2(clockData.yz)-1)*ivec2(2,1);
  vec4 a=texelFetch(profileMap,origin+ivec2(1,0),0);
  vec4 p=waDisplace(texelFetch(profileMap,origin,0),a,clockData,shape);
  if(lower)p.y-=a.z;
  return p;
}
void main(){
  int n=int(clockData.y);
  ivec2 c=ivec2(gl_VertexID%n,gl_VertexID/n);
  bool lower=c.y>=int(clockData.z);
  if(lower)c.y-=int(clockData.z);
  vec4 point=readGrid(c,lower);
  vec3 u=readGrid(c+ivec2(1,0),lower).xyz-readGrid(c-ivec2(1,0),lower).xyz;
  vec3 v=readGrid(c+ivec2(0,1),lower).xyz-readGrid(c-ivec2(0,1),lower).xyz;
  vec3 normal=lower?cross(u,v):cross(v,u);
  sheetNormal=normal*inversesqrt(max(1.e-16,dot(normal,normal)));
  vec4 chart=texelFetch(profileMap,c*ivec2(2,1)+ivec2(1,0),0);
  vec2 film=clockData.w>1.5 ? chart.xy : vec2(1.);
  if(lower)film.y=min(film.y,chart.w);
  if(clockData.w>2.5)film.x=film.x*10.-7.;
  sheetFilm=vec3(point.w,film);
  sheetView=(modelViewMatrix*vec4(point.xyz,1.)).xyz;
  gl_Position=projectionMatrix*vec4(sheetView,1.);
}
`
// Interpolate the actual normal. Interpolation after oct encoding crosses
// the fold seam on the inside of a barrel and produces spurious ridges.
export const gridFragment=/* glsl */`
varying vec3 sheetNormal;
varying vec3 sheetFilm;
uniform vec4 clockData;
void main(){
  if(sheetFilm.z<0.)discard;
  vec2 oct=sheetNormal.xz/max(1.e-7,dot(abs(sheetNormal),vec3(1.)));
  if(sheetNormal.y<0.)oct=(1.-abs(oct.yx))*(step(vec2(0.),oct)*2.-1.);
  // Keep the low part of a metre label near zero in the fp16 target.
  // Encode after interpolation so triangles can span a tile boundary.
  vec2 film=sheetFilm.xy;
  if(clockData.w>2.5){
    float tile=clamp(floor(4.*film.y+.5),-24.,24.);
    film=vec2(tile+.875*clamp(film.x,.0,1.),film.y-.25*tile);
  }
  gl_FragColor=vec4(.5+.5*oct,film);
}`
