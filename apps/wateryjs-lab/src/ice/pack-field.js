import {LinearFilter,LinearMipmapLinearFilter,MirroredRepeatWrapping,RenderTarget,UnsignedByteType,Vector4} from 'three'

// What the sea has to know about the ice on it. The map is a top view in rest
// coordinates of the water: red = signed distance to the nearest floe
// (-5 m outside .. 3 m inside), green = draught / 4 m, blue = floe seed.
export const packRange=[-5,3]
const ramp=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)}

export function createPackField(level=0){
  const target=new RenderTarget(2,2,{type:UnsignedByteType,generateMipmaps:true,
    minFilter:LinearMipmapLinearFilter,magFilter:LinearFilter,
    wrapS:MirroredRepeatWrapping,wrapT:MirroredRepeatWrapping})
  target.texture.name='Pack ice map'
  target.texture.anisotropy=4
  return {level,target,uniforms:{packMap:target.texture,
    // centre x, z and 1/size
    packRect:new Vector4(0,0,0,0),
    // direction into the ice, offset of the edge line, waviness in metres
    packEdge:new Vector4(0,-1,1e6,0),
    // freeze, melt, freeboard, share of the swell that survives
    packState:new Vector4(0,0,.4,.36)},
    dispose(){target.dispose()}}
}
// Metres behind the ragged edge of the pack. Twin of packIn in the shader.
export function packInside(x,z,e){
  const s=x*-e.y+z*e.x
  return x*e.x+z*e.y-e.z+e.w*(.6*Math.sin(s*.041+.7)+.3*Math.sin(s*.097+2.1)+.14*Math.sin(s*.23+4))
}
// Share of the long waves left at this depth into the ice. Twin of packDamp.x.
export const packHeave=(x,z,e,state)=>heaveAt(packInside(x,z,e),state)
export function heaveAt(inside,state){
  const solid=ramp(.35,.95,state.x),low=state.w*(1-.72*solid)
  return low+(1-low)*Math.exp(-Math.max(0,inside)/(70-32*solid))
}
