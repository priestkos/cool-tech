# Water optics for Three.js

Use `createWaterCapture` with Three.js WebGLRenderer and a perspective camera. `waterOpticsGLSL` includes the view-space reflection tracer, refraction helpers, Fresnel reflectance and water-column absorption. Distances are in metres and colours are linear. The host supplies the water geometry, a depth estimate, lighting and the sky or environment reflection.

## One scene pass

```js
import * as THREE from 'three';
import {createWaterCapture} from './capture.js';
import {waterOpticsGLSL} from './optics.js';

const bed = createWaterCapture();
const target = new THREE.WebGLRenderTarget(width, height, {
  type: THREE.HalfFloatType,
  depthTexture: new THREE.DepthTexture(width, height, THREE.UnsignedIntType)
});
const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {...bed.uniforms},
  vertexShader: `
    varying vec3 eye;
    void main() {
      eye = (modelViewMatrix * vec4(position, 1.)).xyz;
      gl_Position = projectionMatrix * vec4(eye, 1.);
    }`,
  fragmentShader: waterOpticsGLSL + `
    varying vec3 eye;
    void main() {
      vec3 body = vec3(.05, .13, .14);
      vec3 sky = vec3(.35, .52, .73);
      vec3 i = normalize(eye);
      vec3 up = mat3(viewMatrix) * vec3(0., 1., 0.);
      vec3 n = up;
      float depth = .62, path, contact;
      vec3 under = body;
      if (waterCapture > .5) {
        vec3 bottom = waterBelow(eye, i, n, up, depth, path, contact);
        under = waterColumnLight(bottom, body, vec3(.3, .18, .23), path, .8, depth);
        vec4 hit = reflectedBank(eye, reflect(i, n), up, .035);
        sky = mix(sky, hit.rgb, hit.a);
      }
      float f = waterFresnel(clamp(dot(-i, n), 0., 1.));
      gl_FragColor = vec4(mix(under, sky, f), 1.);
    }`
});

waterMesh.material = material;
const detach = bed.watch(waterMesh, -1);

function draw() {
  bed.prepare(renderer, camera, target);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  // Present target.texture in the host's normal output pass.
}
```

Share one capture across the water meshes of a view. Keep the uniform objects by reference. Call `prepare(renderer, camera, target)` once per view after updating the camera. The first watched, visible water mesh copies opaque colour and depth in a single blit. Set its transparent render order before other transparent objects. Later water draws reuse that snapshot. A view with no visible watched mesh performs no blit. For manual ordering, call `resolve(renderer, camera)` once while the opaque target is bound, immediately before drawing any water.

The target defaults to the currently bound render target. Pass `null` when the host will bind its full drawing-buffer-sized target later. For smaller targets, supply the target explicitly. The automatic path requires one full-size RGBA16F attachment with DEPTH_COMPONENT24, or an RGBA8 target paired with `createWaterCapture({type: THREE.UnsignedByteType})`. An HDR renderer needs floating-point colour attachment support. Full-size multisample targets are supported.

## Reuse an existing opaque pass

If an opaque colour and depth texture already exist, call `bed.bind(camera, opaqueTarget)` after resolving the opaque pass. Draw water to a **different** target of the same dimensions and view. No hook or blit is needed. Reading from an active draw attachment creates a feedback loop. `bind` and `prepare` return false on unsupported inputs. Use `bed.reset()` to explicitly disable a capture for an inactive view.

Use a centred or off-axis perspective projection with conventional WebGL depth, a full viewport, matching pixel dimensions and no scissor. The adapter tracks projection offsets, including camera jitter. Orthographic, reversed-depth, logarithmic-depth, array, cube and multiple-colour targets are outside this contract. The direct path cannot detect a logarithmic depth encoding in a supplied texture. In those cases use the host fallback. Always check `waterCapture` before reading the textures.

## Shader inputs and limits

- `waterBelow(position, incident, normal, up, depth, path, contact)` returns refracted bed radiance. All vectors are in view space. Use unit directions, an incident ray pointing away from the camera, a perturbed surface normal and an unperturbed local up vector. Supply a nonnegative vertical depth as an in/out float. The two output floats give the estimated optical path and a shoreline contact measure. Depth rejection uses signed distances to the local water plane. The lookup is limited to 0.092 UV units and uses two depth and two colour reads.
- `reflectedBank(position, ray, up, footprint)` takes the reflected unit direction and an approximate surface footprint in metres per pixel. It returns linear RGB and a confidence weight. Blend with an environment reflection. Traces are limited to 63 metres with a fade beyond 24 metres. They use at most 24 depth and three colour reads. Thin surfaces may be missed on long rays. Hidden and off-screen surfaces require a fallback.
- `reflectedRay(sceneDepth, clip, start, ray, range[, projectionOffset])` is the lower-level trace. Its XY result is a **pixel centre**. Multiply by `waterPixel` to obtain normalized UV. Z is travel in metres and W is confidence. `clip` holds near, far, half the horizontal projection scale and half the vertical scale. The optional offset is minus half the projection matrix elements 8 and 9.
- `waterColumnLight(bed, body, silt, path, incoming, drop)` combines bed radiance, body colour, additional spectral extinction, the viewing path, the sunlight path and the vertical depth. `waterFresnel(cosine)` expects the clamped incident cosine for air above water.
- `waterOpticsGLSL` already contains `columnGLSL` and `reflectedRayGLSL`. Include each GLSL definition only once.

## Lifetime

`bed.stats` reports cumulative blits (`resolves`), the owned target size (`allocation`) and whether capture succeeded (`active`). The function returned by `watch` restores the previous render hook and order. Calling `bed.dispose()` detaches all remaining hooks and frees the internal target. The host retains ownership of borrowed targets, camera, renderer, geometry and materials. Dispose those separately.

## Caustics attached to the visible bed

Pass a final `out vec4 receiver` to `waterBelow` to get the offset in view-space metres from the surface to the refracted opaque sample. The fourth channel is confidence. At a rejected foreground sample or a clipped trace, fade the caustics with that confidence. Do not interpolate the footprint back towards the eye. Both overloads use the same two depth and two colour reads.

```glsl
vec4 receiver;
vec3 bed = waterBelow(eye, i, n, up, depth, path, contact, receiver);
float incoming;
vec3 entry = waterSunEntry(receiver.xyz, up, toSun, incoming);
```

Use the same orthonormal basis for all three vectors. Transform the offset `entry` into the surface chart and add it to the surface hit before reading the long and short irradiance bands. `waterBedFocus(vec2(longFlux, shortFlux), incoming, visibility * receiver.w)` returns a signed adjustment for the direct component of bed light. Both fluxes have mean one. Fade or skip the extra lookups in shadow and when no bed capture is available. The ray can only recover visible opaque geometry. At depth discontinuities the approximation deliberately loses contrast.
