import {Float32BufferAttribute,IcosahedronGeometry,MathUtils,Vector3} from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';

// Rounded intersections along the original radial direction leave one
// closed manifold. Clamping xyz separately folded the shoulders back on
// themselves and made the same rectangular cap on every boulder.
function worn(a,b,r){
  const u=Math.max(r-Math.abs(a-b),0);
  return Math.min(a,b)-.25*u*u/r;
}
export function cobbleShape(form=0){
  const raw=new IcosahedronGeometry(1,4);
  raw.deleteAttribute('normal');raw.deleteAttribute('uv');
  const g=mergeVertices(raw,1e-5);
  raw.dispose();
  const p=g.attributes.position,q=new Vector3(),uv=[],pigment=[];
  const phase=form*2.39,tilt=.28*Math.cos(phase),pitch=.19*Math.sin(phase+.58);
  for(let i=0;i<p.count;i++){
    q.fromBufferAttribute(p,i);
    const {x,y,z}=q;
    // Keep the bedding visible above the waterline. The lower pole
    // remains deep in the soil even if the top fractures at an angle.
    const fault=Math.tanh(12*(z+.37*x-.19-.14*Math.sin(phase)));
    const joint=(a,b,c,h)=>h/Math.max(.15,x*a+y*b+z*c);
    let r=.958+.065*Math.sin(x*5.31+2.17*z+phase)*Math.cos(3.2*y-2.42*x)
      +.027*Math.sin(9.82*z+5.88*y-phase)+.024*Math.sin(11.9*x+3.33*z+phase);
    r=worn(r,joint(tilt,1,pitch,.752-.079*fault+.021*Math.sin(x*11+phase)),.17);
    r=worn(r,joint(.82,.59,-.34,.73+.065*fault),.104);
    r=worn(r,joint(-.34,.36,-.86,.823+.064*Math.sin(phase)),.154);
    r=worn(r,joint(-.92,-.22,.31,.869+.03*Math.cos(phase)),.092);
    q.multiplyScalar(r);
    q.y=Math.min(.932,q.y);
    q.z*=.938+.044*Math.sin(phase);
    const edge=MathUtils.smoothstep(q.y,-.35,.61);
    const seam=1-.23*(1-MathUtils.smoothstep(Math.abs(q.y+x*tilt+z*pitch-.32),.0,.084));
    const tone=seam*(.775+.226*edge+.059*Math.cos(4*x-3*z+phase)+.031*fault);
    pigment.push(tone,tone*(1.025-.044*edge),tone*(.924+.043*edge));
    uv.push(x,z);
    p.setXYZ(i,q.x,q.y,q.z);
  }
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setAttribute('color',new Float32BufferAttribute(pigment,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

// Stable variants without changing the order, number or visibility of
// the spatial instance batches. The same geometry serves many patches.
export function cobbleForm(key){
  let h=0;
  for(let i=0;i<key.length;i++)h=Math.imul(h,31)+key.charCodeAt(i)|0;
  return (h^(h>>>3))&3;
}

// Project a signed distance field into each instance's local coordinates.
// The callback receives a temporary world point and returns metres, positive
// above the water. Three symmetric differences span the actual stone, so
// yaw, scale, a tilted bank and downstream head loss are all represented.
// Bake once, or refresh when the placement or the water profile changes.
export function cobblePlaneWriter(distance){
  const centre=new Vector3(),axis=new Vector3(),sample=new Vector3();
  function component(matrix,index){
    axis.setFromMatrixColumn(matrix,index);
    const high=distance(sample.copy(centre).addScaledVector(axis,.5));
    const low=distance(sample.copy(centre).addScaledVector(axis,-.5));
    return high-low;
  }
  return function write(matrix,attribute,i){
    centre.setFromMatrixPosition(matrix);
    const height=distance(sample.copy(centre));
    const x=component(matrix,0),y=component(matrix,1),z=component(matrix,2);
    if(!Number.isFinite(height+x+y+z)||x*x+y*y+z*z<1e-14)
      throw new RangeError('Invalid local water plane');
    attribute.setXYZW(i,x,y,z,height);
  };
}

const vary=/* glsl */`
varying vec3 cobblePoint,cobbleAxis;
varying vec2 stoneBand;
`;

// Use one sandstone PBR tile on the three orthogonal fracture planes.
// The map's slope is a gradient in *metres*. Project the combined
// gradient into the view plane to shade the sides without a pole seam.
export function shadeCobble(shader,world,{plane=false}={}){
  shader.uniforms.stoneRain=world.uniforms.wet;
  shader.uniforms.stoneFrost=world.uniforms.snowCover;
  shader.vertexShader=vary+'attribute '+(plane?'vec4':'vec2')+' cobbleLevel;\n'+shader.vertexShader
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 axes=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec4 shore=${plane?'cobbleLevel':'vec4(0.,cobbleLevel.x,0.,cobbleLevel.y)'};
      cobblePoint=position*axes+vec3(shore.w*7.3,axes.z*4.7,axes.x*2.65);
      cobbleAxis=normalize(normal/axes);
      stoneBand=vec2(dot(position,shore.xyz)+shore.w,dot(cobbleAxis,normalize(shore.xyz/axes)));`);
  shader.fragmentShader=vary+'uniform float stoneRain,stoneFrost;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`
      vec3 w=cobbleAxis*cobbleAxis;
      w=w*w*w;
      w/=max(.0001,w.x+w.y+w.z);
      vec3 r=cobblePoint*2.14;
      vec3 tile=texture2D(map,r.zy).rgb*w.x+texture2D(map,r.xz).rgb*w.y+texture2D(map,r.xy).rgb*w.z;
      vec4 side=texture2D(normalMap,r.zy),cap=texture2D(normalMap,r.xz),lip=texture2D(normalMap,r.xy);
      vec3 slope=vec3(0.,side.g,side.r)*w.x+vec3(cap.r,0.,cap.g)*w.y+vec3(lip.r,lip.g,0.)*w.z;
      slope=2.*slope-(1.-w);
      float grain=dot(tile,vec3(.39,.46,.15));
      float relief=dot(vec3(side.a,cap.a,lip.a),w);
      diffuseColor.rgb*=tile;
    `)
    .replace('#include <color_fragment>',`#include <color_fragment>
      float mottling=(grain-.18)*.077+(relief-.63)*.083;
      float tide=stoneBand.x+mottling;
      float film=1.-smoothstep(.0,.046,tide);
      float wick=1.-smoothstep(.011,.106,tide);
      float under=1.-smoothstep(-.068,.011,tide);
      float algae=wick*(1.-under*.72)*(1.-smoothstep(.042,.232,grain));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.74,.47),algae);
      diffuseColor.rgb*=1.-(.218*max(wick,stoneRain)+.061*film)*(1.-.64*under);
      float ice=stoneFrost*smoothstep(.34,.95,stoneBand.y)*smoothstep(.01,.08,tide);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.655,.697),ice);`)
    .replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=mix(clamp(relief,.46,.94),.25+.21*relief,max(film,.62*stoneRain));`)
    .replace('#include <normal_fragment_maps>',`
      vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
      vec3 a=cross(sy,normal),b=cross(normal,sx);
      float det=dot(sx,a);
      vec3 corr=a*dot(dFdx(cobblePoint),slope)+b*dot(dFdy(cobblePoint),slope);
      float footprint=max(length(sx),length(sy));
      normal=normalize(normal+corr*sign(det)/max(1e-9,abs(det))*
        (.58-.32*film)*(1.-smoothstep(.004,.028,footprint)));`)
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
      #if NUM_HEMI_LIGHTS > 0
        // A shallow gravel bed returns some downwelling skylight to
        // the submerged, downward-facing flanks. Keep the line of damp
        // stone just above it dark. Night follows the same sky source.
        float flank=under*(1.-smoothstep(.01,.74,stoneBand.y));
        vec3 bedBounce=hemisphereLights[0].skyColor*vec3(.36,.39,.33);
        reflectedLight.indirectDiffuse+=RECIPROCAL_PI*bedBounce*diffuseColor.rgb*flank;
      #endif`);
}
