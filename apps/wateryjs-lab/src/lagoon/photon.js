import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, ShaderMaterial } from 'three'

// Static photon mesh in the parameter space of the water surface. The GPU
// maps it to the receiver plane, with one channel per depth. Overlapping
// folds add radiance. The last mip of this target contains the tile mean
// used in lgFocus, so normalising energy never needs a GPU readback.
export function photonGrid(focus) {
  const { side, count, length, margin } = focus
  const p = new Float32Array(count*3), scale = length/(side-2*margin-1)
  for (let j=0,k=0; j<side; j++) for (let i=0; i<side; i++,k+=3) {
    p[k]=(i-margin)*scale
    p[k+1]=(j-margin)*scale
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new BufferAttribute(p,3))
  geo.setIndex(new BufferAttribute(focus.index,1))
  return geo
}

export const photonOptions = {
  blending:AdditiveBlending, transparent:true, side:DoubleSide, forceSinglePass:true,
  depthTest:false, depthWrite:false, toneMapped:false, fog:false
}

export const photonWGSL = /* wgsl */`
fn mapPhoton(p:vec3f, tileInfo:vec4f, layer:vec4f, sun:vec4f, below:vec4f, cap:f32, field:texture_2d<f32>, sm:sampler)->vec3f{
  let h=2.*tileInfo.z;
  let uv=p.xy/tileInfo.x+tileInfo.z;
  let dx=vec2f(h,0.);
  let dz=vec2f(0.,h);
  let ray=bendRay(uv,sun,below,field,sm);
  let dr=layer.x/(2.*tileInfo.x*h);
  let tx=(bendRay(uv+dx,sun,below,field,sm)-bendRay(uv-dx,sun,below,field,sm))*dr;
  let tz=(bendRay(uv+dz,sun,below,field,sm)-bendRay(uv-dz,sun,below,field,sm))*dr;
  let det=(1.+tx.x)*(1.+tz.y)-tx.y*tz.x;
  let gain=1./(max(abs(det),.0001)+1./cap);
  return vec3f(2.*(p.xy+layer.x*ray)/tileInfo.x-1.,gain);
}
fn bendRay(uv:vec2f, sun:vec4f, below:vec4f, field:texture_2d<f32>, sm:sampler)->vec2f{
  let v=textureSampleLevel(field,sm,uv,0.).yz;
  let b=refract(-sun.xyz,normalize(vec3f(-v.x,1.,-v.y)),1./1.333);
  return b.xz/(-b.y)+below.xz/below.y;
}
`

export function photonGL(u, layer, field) {
  return new ShaderMaterial({
    ...photonOptions,
    uniforms:{ lgTiles:u.lgTiles, lgSun:u.lgSun, lgSunW:u.lgSunW, lgLayers:u.lgLayers, layer:{value:layer}, field:{value:field} },
    vertexShader:/* glsl */`
      uniform vec4 lgTiles,lgSun,lgSunW,lgLayers,layer;
      uniform highp sampler2D field;
      varying vec3 energy;
      vec2 bendRay(vec2 q){
        vec2 v=textureLod(field,q,0.).yz;
        vec3 b=refract(-lgSun.xyz,normalize(vec3(-v.x,1.,-v.y)),1./1.333);
        return b.xz/(-b.y)+lgSunW.xz/lgSunW.y;
      }
      void main(){
        float h=2.*lgTiles.z;
        vec2 q=position.xy/lgTiles.x+lgTiles.z;
        vec2 dx=vec2(h,0.),dz=vec2(0.,h);
        vec2 ray=bendRay(q);
        float dr=layer.x/(2.*lgTiles.x*h);
        vec2 tx=(bendRay(q+dx)-bendRay(q-dx))*dr;
        vec2 tz=(bendRay(q+dz)-bendRay(q-dz))*dr;
        float det=(1.+tx.x)*(1.+tz.y)-tx.y*tz.x;
        energy=layer.yzw/(max(abs(det),.0001)+1./lgLayers.w);
        gl_Position=vec4(2.*(position.xy+layer.x*ray)/lgTiles.x-1.,0.,1.);
      }
    `,
    fragmentShader:'varying vec3 energy;void main(){gl_FragColor=vec4(energy,1.);}'
  })
}
