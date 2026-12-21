import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMLoaderPlugin } from "@pixiv/three-vrm";

// Keep this rig separate from existing world lights when matching the editor.
export function studioLights({
  azimuth = 31,
  elevation = 41,
  intensity = 100,
} = {}) {
  const sky = new T.HemisphereLight(0xffffff, 0xe4e2f0, 1.35);
  const sun = new T.DirectionalLight(0xfffaf4, (1.85 * intensity) / 100);
  const a = T.MathUtils.degToRad(azimuth),
    e = T.MathUtils.degToRad(elevation);
  sun.position
    .set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
    .multiplyScalar(6);
  return [sky, sun];
}

export async function loadMazat(id, base = "/mazat/") {
  const url = base + encodeURIComponent(id);
  const loader = new GLTFLoader().register(
    (parser) => new VRMLoaderPlugin(parser),
  );
  const [gltf, settings] = await Promise.all([
    loader.loadAsync(url + ".vrm"),
    fetch(url + ".json").then((r) => r.json()),
  ]);
  const vrm = gltf.userData.vrm;
  if (!vrm?.humanoid || !vrm.materials.some((m) => m.isMToonMaterial))
    throw Error("Expected a rigged MToon avatar");
  applyMazatStyle(vrm, gltf.parser.json);
  vrm.userData?.setPS2Light?.(settings.light);
  vrm.update(0);
  return { vrm, lights: studioLights(settings.light), settings };
}

export async function previewMazat(id, canvas, base = "/mazat/") {
  const { vrm, lights } = await loadMazat(id, base);
  const scene = new T.Scene();
  scene.background = new T.Color(0x8594b0);
  scene.add(vrm.scene, ...lights);
  const height = new T.Box3().setFromObject(vrm.scene, true).max.y;
  const camera = new T.PerspectiveCamera(27, 768 / 896, 0.015, 60);
  camera.position.set(0, height * 0.67, height * 1.53);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(768, 896, false);
  renderer.render(scene, camera);
  return { vrm, scene, camera, renderer };
}

// Extend the MToon lighting pass so skinning, alpha, facial expressions and
// the outline pass use the same geometry as the standard VRM renderer.
const threeTones = `
  float w = max(0.022, 1.0-shadingToonyFactor);
  float dark = smoothstep(-0.24-w, -0.24+w, shading);
  float sun = smoothstep(0.13-w, 0.13+w, shading);
  shading = 0.42*dark + 0.58*sun;
`;
const hairLustre = `
#if NUM_DIR_LIGHTS > 0 && !defined(OUTLINE)
  vec3 L = directionalLights[0].direction;
  float lit = smoothstep(0.25,0.48,dot(normal,L));
  float strand = dot(normal,normalize(viewDir+L));
  float band = smoothstep(0.90,0.965,strand)*(1.-smoothstep(.035,.078,abs(normal.y-.48)));
  col += vec3(.088,.057,.041)*band*lit*clamp(1.0-shadeColorFactor.g,0.,1.)*min(1.,length(directionalLights[0].color));
#endif
`;
// Adapted from the Marigold desert portrait. Use paper-white glints on
// dark strands, a hard light break and solid ink on the outline pass.
const ink = `
  float value=dot(col,vec3(.30,.59,.11));
  #if defined(OUTLINE)
    value=.002;
  #else

    #if NUM_DIR_LIGHTS > 0
      float facing=abs(dot(normal,viewDir));
      float side=dot(normal,directionalLights[0].direction);
      float strength=clamp(1.-shadeColorFactor.r,0.,1.);
      float power=clamp(length(directionalLights[0].color),0.,1.);
      #ifdef MAZAT_HAIR
        float glint=1.-smoothstep(.011,.028,abs(normal.y-.57));
        float silhouette=1.-smoothstep(.008,.023,abs(facing-.28));
        float accent=max(glint*smoothstep(.32,.45,facing),silhouette*step(.06,normal.y));
        value=mix(value,.96,accent*smoothstep(.33,.51,side)*strength*power);
      #endif
      #ifdef MAZAT_CLOTH
        value*=1.-strength*.95*(1.-smoothstep(-.32,-.27,side+shadingShiftFactor));
      #endif
    #endif
  #endif
  col=vec3(clamp(value,0.,1.));
`;
export function applyMazatStyle(vrm, doc) {
  if (doc.asset.extras?.mazatBuild === "PS2") return applyPS2(vrm);
  const preset = doc.asset.extras?.mazatStyle;
  if (preset !== "Hoyo" && preset !== "Manga") return;
  for (const m of vrm.materials) {
    if (!m.isMToonMaterial) continue;
    const hair = /hair/i.test(m.name) && !/hairback/i.test(m.name);
    const cloth = /_CLOTH|shirt|jacket|pants|dress|boots|shoes|fabric/i.test(
      m.name,
    );
    const compile = m.onBeforeCompile,
      key = m.customProgramCacheKey;
    m.customProgramCacheKey = () =>
      key() + "-mazat-" + preset + "-" + hair + "-" + cloth;
    m.onBeforeCompile = (shader, renderer) => {
      compile.call(m, shader, renderer);
      let fs = shader.fragmentShader;
      if (preset === "Hoyo") {
        fs = fs.replace(
          "shading = linearstep( -1.0 + shadingToonyFactor, 1.0 - shadingToonyFactor, shading );",
          threeTones,
        );
        if (hair)
          fs = fs.replace(
            "col += rimMix * rim;",
            "col += rimMix * rim;" + hairLustre,
          );
      } else {
        fs =
          (hair
            ? "#define MAZAT_HAIR\n"
            : cloth
              ? "#define MAZAT_CLOTH\n"
              : "") +
          fs.replace(
            "col += totalEmissiveRadiance;",
            "col += totalEmissiveRadiance;" + ink,
          );
      }
      shader.fragmentShader = fs;
    };
    m.needsUpdate = true;
  }
}

// This module also ships standalone in the Three.js integration kit.
function applyPS2(vrm) {
  const keyLight = { value: new T.Vector3() },
    power = { value: 1 };
  vrm.userData ??= {};
  vrm.userData.setPS2Light = (settings) => {
    const { azimuth = 31, elevation = 41, intensity = 100 } = settings ?? {};
    const a = T.MathUtils.degToRad(azimuth - 31),
      e = T.MathUtils.degToRad(elevation - 41);
    keyLight.value
      .set(-0.72, 0.91, 0.68)
      .normalize()
      .applyAxisAngle(new T.Vector3(1, 0, 0), -e)
      .applyAxisAngle(new T.Vector3(0, 1, 0), a);
    power.value = intensity / 100;
  };
  vrm.userData.setPS2Light();
  const cache = new Map();
  vrm.scene.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.isOutline) {
      o.visible = false;
      return;
    }
    if (!cache.has(m)) cache.set(m, ps2Material(m, keyLight, power));
    o.material = cache.get(m);
  });
}
function ps2Material(m, keyLight, power) {
  const name = m.name || "",
    eye = /Eye|FaceBrow/.test(name),
    skin = /_SKIN/.test(name),
    hair = /_Hair/.test(name);
  const mat = new T.MeshBasicMaterial({
    name,
    color: m.color ?? 0xffffff,
    vertexColors: true,
    map: m.map,
    side: T.DoubleSide,
    alphaTest: /Neck|Arms/.test(name) ? 0.19 : Math.max(m.alphaTest || 0, 0.37),
  });
  if (m.map) {
    m.map.magFilter = T.NearestFilter;
    m.map.minFilter = T.LinearMipmapLinearFilter;
    m.map.needsUpdate = true;
  }
  mat.customProgramCacheKey = () => "mazat-ps2-" + name;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { keyLight, power });
    const vary = "varying vec3 labN,labP,labObject;\n";
    shader.vertexShader =
      vary +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nlabN=transformedNormal; labP=mvPosition.xyz; labObject=position;",
      );
    shader.fragmentShader =
      vary +
      "uniform vec3 keyLight; uniform float power;\n" +
      shader.fragmentShader
        .replace(
          "#include <opaque_fragment>",
          `
 vec3 sn=normalize(labN);
 if(sn.z<0.)sn=-sn;
 vec3 fn=normalize(cross(dFdx(labP),dFdy(labP)));
 if(fn.z<0.)fn=-fn;
 vec3 n=normalize(mix(sn,fn,.86*${eye ? "0.2" : skin ? "0.78" : hair ? "0.86" : "0.97"}));
 vec3 l=keyLight;
 float dp=dot(n,l);
 float key=smoothstep(-.52,.99,dp);
 float side=max(0.,dot(n,normalize(vec3(.85,.51,-.52))));
 float rim=smoothstep(.25,.89,side);
 float lift=max(0.,dot(n,normalize(vec3(.3,-1.,.22))));
 vec3 base=diffuseColor.rgb;
 vec3 shadow=vec3(.235,.218,.344);
 vec3 lit=vec3(1.35,1.19,1.18);
 float spec=max(0.,dot(n,normalize(l+vec3(0.,0.,1.))));
 vec3 result=base*mix(shadow,lit,key);
 vec3 edge=vec3(.29,.48,1.);
 float fres=1.-max(0.,n.z);
 ${eye ? `result=base*vec3(.99,.91,.96)*mix(.8,1.,key);` : ""}
 ${
   /EyeIris/.test(name) && m.map
     ? `
 vec2 uv=vec2(fract(vMapUv.x*2.)-.5,vMapUv.y-.497);
 vec2 q=uv*vec2(2.8,3.7);
 float r=length(q);
 result=base*mix(.49,1.42,smoothstep(-.55,.83,q.y));
 result*=1.-.62*smoothstep(.69,.97,r);
 result*=.32+.68*smoothstep(.28,.41,length(q*vec2(1.34,.94)));
 result+=vec3(.96,.96,.98)*(1.-smoothstep(.105,.18,length(q-vec2(-.28,-.08))));
 result+=vec3(.26,.17,.09)*(1.-smoothstep(.05,.09,length(q-vec2(.26,.46))));
 `
     : ""
 }
 ${
   skin
     ? `
 result+=vec3(.08,.047,.031)*pow(spec,25.);
 result+=lift*lift*vec3(.03,.015,.032);
 result+=base*vec3(.18,.052,.035)*exp(-pow(abs(dp+.08)*3.,2.));
 result+=edge*rim*.36;`
     : ""
 }
 ${
   hair && m.map
     ? `
 float ridge=abs(n.y-.48+.13*n.x+.052*sin(73.*labObject.x)+.034*cos(124.*labObject.z));
 float band=(1.-smoothstep(.02,.29,ridge));
 float strand=step(.61,fract(vMapUv.x*4.+.06*sin(vMapUv.y*10.)));
 vec3 glow=vec3(.071,.056,.11);
 float gloss=.72+.23*clamp(1.-abs(2.*vMapUv.x-1.),0.,1.)+.055*strand;
 result=base*mix(shadow,lit,.86*key)*gloss;
 result+=glow*(.08+band*band*(.25+.35*key+.14*strand))*(.5+spec);
 result+=edge*(.27*rim+.032*fres*fres);
 `
     : ""
 }
 ${
   !eye && !skin && !hair
     ? `
 result+=vec3(.043,.037,.05)*pow(spec,21.)+edge*(.19*rim+.012*fres);
 result+=lift*.012*vec3(1.,.32,.34);`
     : ""
 }
 ${/Mazat|Rose/.test(name) ? `result=base*(.4+key*1.25)+pow(spec,8.)*vec3(.89,.68,.38)+rim*vec3(.84,.59,.34);` : ""}
 result+=vec3(.012,.017,.022)*pow(1.-key,2.);
 result=mix(result,vec3(.003,.005,.012),.05);
 outgoingLight=result*(.32+.68*power);
 #include <opaque_fragment>`,
        )
        .replace(
          "#include <colorspace_fragment>",
          `#include <colorspace_fragment>
 vec2 cell=floor(gl_FragCoord.xy);
 float d=(mod(cell.x+cell.y,2.)-.5)*.69+(mod(floor(cell.x*.5)+floor(cell.y*.5),2.)-.5)*.3;
 gl_FragColor.rgb=floor(gl_FragColor.rgb*40.+.5+d*.29)/40.;`,
        );
  };
  return mat;
}
