// Moonlight in the air of the hall: for every pixel, walk the line of sight through the hall and add up the
// light the dust scatters toward us wherever the moon gets in (through a window opening, coloured by its
// glass once it has filled). The openings come from the same textures as the glass, so the shafts carry
// the tracery and the medallions in them.
import { Fn, Loop, float, vec3, vec4, uniform, screenUV, screenCoordinate, fract, dot, texture, vec2, smoothstep, clamp, max, min, getViewPosition, cameraProjectionMatrixInverse, cameraWorldMatrix, cameraPosition, normalize, length, select } from 'three/tsl';

export function createShafts({ depth, camera, through, noiseTex, time, moonDir, steps = 22, maxDist = 34 }) {
  // a post pass draws with its own flat camera, so the scene camera's matrices come in as uniforms
  const projInv = uniform(camera.projectionMatrixInverse), camWorld = uniform(camera.matrixWorld), camPos = uniform(camera.position);
  const U = { power: uniform(1), density: uniform(0.022), color: uniform(vec3(0.62, 0.72, 1.0)), debug: uniform(0) };
  const L = vec3(moonDir.x, moonDir.y, moonDir.z);
  const node = Fn(() => {
    const d = depth.sample(screenUV).r;
    const vp = getViewPosition(screenUV, d, projInv);
    const wp = camWorld.mul(vec4(vp, 1)).xyz;
    const ray = wp.sub(camPos);
    const dist = min(length(ray), float(maxDist));
    const dir = normalize(ray);
    // a different start in each pixel, so the steps don't show as bands
    const jit = fract(float(52.9829189).mul(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)))));
    const acc = vec3(0).toVar();
    Loop(steps, ({ i }) => {
      const s = float(i).add(jit).div(steps);
      const X = camPos.add(dir.mul(s.mul(dist)));
      // only inside the hall (the walls stop the moon everywhere else)
      const inside = smoothstep(-6.35, -6.0, X.x).mul(smoothstep(6.2, 5.9, X.x)).mul(smoothstep(-14.3, -13.9, X.z)).mul(smoothstep(0.0, 0.3, X.y));
      const th = through(X);
      const n1 = texture(noiseTex, X.xz.mul(0.09).add(vec2(time.mul(0.006), 0))).g;
      const n2 = texture(noiseTex, X.zy.mul(0.12).add(vec2(0, time.mul(-0.004)))).b;
      const dens = n1.mul(n2).mul(1.9).add(0.35).mul(float(1.25).sub(X.y.mul(0.035)));
      acc.addAssign(th.tint.mul(th.open).mul(dens).mul(inside));
    });
    // light is scattered a little more toward the way it is going
    const g = 0.35;
    const cosT = dot(dir, L);
    const phase = float(1 - g * g).div(float(1 + g * g).sub(cosT.mul(2 * g)).pow(1.5)).mul(0.6);
    const shaft = acc.mul(dist.div(steps)).mul(U.density).mul(phase).mul(U.color).mul(U.power);
    const mid = through(camPos.add(dir.mul(dist.mul(0.5))));
    return U.debug.equal(1).select(vec3(dist.div(maxDist)), U.debug.equal(2).select(vec3(mid.open), U.debug.equal(3).select(acc.div(steps), shaft)));
  })();
  return { node, U };
}
