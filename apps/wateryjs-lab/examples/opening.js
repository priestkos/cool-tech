import * as T from 'three'
const {sin,cos,min,max}=Math,S=(a,b,x)=>{const f=max(0,min(1,(x-a)/(b-a)));return f*f*(3-2*f)}
const mix=(a,b,f)=>a+(b-a)*f

// The trailer's first shot (?capture&opening): an evening sky over clear
// water. The sun stands in the picture, but the key light comes over the
// camera's shoulder, or boat and water would turn to silhouettes.
function flock(scene){
 const feather=new T.MeshBasicMaterial({color:0x3a2233,side:T.DoubleSide}),birds=[]
 for(const [x,y,z,size,phase] of [[-3.6,5.1,-14,.92,.31],[-5.1,4.5,-16,.8,1.4],[-1.9,5.6,-17,.85,3.8],[.4,5.9,-20,1.08,1.8],[-7.2,6.9,-22,.93,1.3]]){
  const bird=new T.Group(),torso=new T.Mesh(new T.SphereGeometry(1,9,6),feather)
  torso.scale.set(.066,.055,.32);bird.add(torso)
  for(const side of [-1,1]){
   const strip=new T.BufferGeometry(),at=[],index=[]
   for(const [w,h,a,b] of [[0,0,-.165,.14],[.22,.074,-.162,.094],[.397,.09,-.173,.047],[.625,.008,-.064,.084],[.795,-.051,.174,.179]]){
    const n=at.length/3
    at.push(side*w,h,a,side*w,h,b)
    if(n)index.push(n-2,n-1,n,n-1,n,n+1)
   }
   strip.setAttribute('position',new T.Float32BufferAttribute(at,3));strip.setIndex(index)
   bird.add(new T.Mesh(strip,feather))
  }
  bird.scale.setScalar(size);scene.add(bird)
  birds.push((pos,s)=>{
   const a=phase+9*s
   bird.position.set(pos.x+x+1.5*s,y+.08*sin(a),pos.z+z-1.2*s)
   bird.rotation.set(-.04,-.5,.14*sin(a*.33)+.085,'YXZ')
   const flap=.095+.35*sin(a)*(.44+.54*cos(s*3+phase))
   bird.children[1].rotation.z=-flap;bird.children[2].rotation.z=flap
  })
 }
 return birds
}
export function createOpening(scene,u,light,renderer){
 const birds=flock(scene)
 u.dusk.value=1
 renderer.toneMappingExposure=1.12
 return {
  // Eye and target relative to the boat, for a shot from 0.6 to 2.3 s.
  camera(t,eye,look){
   const s=.34+.7*(t-.6)/1.7,fall=S(0,.9,s),rise=S(.38,1.05,s)
   eye.set(mix(2.15,.3,S(.15,1,s)),mix(1.02,3.3,rise),mix(1.75,4.6,fall))
   look.set(mix(-.35,0,fall),mix(.42,-.6,rise),mix(-3.4,-.1,rise))
   return mix(66,60,fall)
  },
  light(t,pos){
   for(const fly of birds)fly(pos,t)
   u.uShallowColor.value.setHex(0x55d8dc);u.uDeepColor.value.setHex(0x0b7aa0)
   u.absorb.value.set(.4,.095,.07);u.silt.value=.05
   u.uSunDir.value.set(.2,.2,-1).normalize()
   u.lightTint.value.set(1.1,.76,.68)
   light.position.set(.7,.8,.9);light.intensity=1.5;light.color.setRGB(1,.8,.74)
  }
 }
}
