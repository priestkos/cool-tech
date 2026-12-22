import { liveSculpt } from "./live-sculpt.js";
import { applyMazatStyle } from "./integration/loader.mjs";
import { setLight, surface } from "./shading.js";
import { playback } from "./playback.js";
import { still } from "./motion.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";

export function preview(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(27, 1, 0.015, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = 0.29;
  controls.maxDistance = 7;
  controls.enableDamping = true;
  controls.autoRotateSpeed = 1.8;
  const loader = new GLTFLoader().register(
    (parser) => new VRMLoaderPlugin(parser),
  );
  const light = new T.DirectionalLight(0xfffaf4, 1.85);
  const sky = new T.HemisphereLight(0xffffff, 0xe4e2f0, 1.35);
  const ground = new T.Mesh(
    new T.PlaneGeometry(14, 14),
    new T.ShadowMaterial({
      transparent: true,
      depthWrite: false,
      opacity: 0.36,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.visible = false;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, {
    left: -2,
    right: 2,
    bottom: -2,
    top: 2,
    near: 0.1,
    far: 16,
  });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.bias = -0.00025;
  light.shadow.radius = 3;
  scene.add(light, sky, ground);
  // Scenery changes only the backdrop and ground shadow. Keep all avatar
  // lighting and material uniforms under the user's Shading controls.
  const shadows = { day: 0x243451, golden: 0x49253f, night: 0x071244 };
  let settings, environment, model, reshape;
  function relight() {
    model?.userData?.setPS2Light?.(settings);
    setLight(light, settings);
    light.position.multiplyScalar(6);
    const intensity = settings?.intensity ?? 100;
    light.castShadow =
      ground.visible =
      renderer.shadowMap.enabled =
        Object.hasOwn(shadows, environment) &&
        light.position.y > 0.05 &&
        intensity > 0;
    if (ground.visible) {
      ground.material.color.setHex(shadows[environment]);
      ground.material.opacity = Math.min(0.45, 0.004 * intensity);
    }
  }
  relight();
  const motion = playback();
  let height = 1.65,
    chibi = false,
    frame = "full",
    revision = 0;
  const clock = new T.Clock();
  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  let move;
  controls.addEventListener("start", () => (move = null));
  // Center tall ears with the face in both the live crop and saved portraits.
  const earRoom = () => (chibi ? Math.max(0, height - 1.265) : 0);
  function cameraView(type = frame, instant = false) {
    frame = type;
    resize();
    const y =
      type === "face"
        ? chibi
          ? 1.035 + earRoom() * 0.5
          : height - 0.183
        : type === "torso"
          ? height * 0.68
          : height * 0.485;
    const distance =
      type === "face"
        ? chibi
          ? (1.2 + earRoom() * 2.4) / Math.min(1, camera.aspect / 0.8)
          : 1.13
        : type === "torso"
          ? height * 1.39
          : height *
            Math.max(2.52, (motion.tpose() ? 2.02 : 1.01) / camera.aspect);
    const target = new T.Vector3(0, y, 0);
    const to = new T.Vector3(0, y + 0.025, distance);
    if (instant || still()) {
      move = null;
      controls.target.copy(target);
      camera.position.copy(to);
      controls.update();
    } else {
      const start = performance.now();
      const origin = controls.target.clone();
      const angle = new T.Spherical().setFromVector3(
        camera.position.clone().sub(origin),
      );
      const end = new T.Spherical().setFromVector3(to.sub(target));
      move = () => {
        const t = still() ? 1 : Math.min(1, (performance.now() - start) / 620);
        const u = t * t * t * (10 + t * (-15 + 6 * t));
        controls.target.lerpVectors(origin, target, u);
        camera.position
          .setFromSphericalCoords(
            T.MathUtils.lerp(angle.radius, end.radius, u),
            T.MathUtils.lerp(angle.phi, end.phi, u),
            angle.theta * (1 - u),
          )
          .add(controls.target);
        if (t >= 1) move = null;
      };
    }
    document
      .querySelectorAll("[data-camera]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", b.dataset.camera === type),
      );
  }
  function draw() {
    const dt = Math.min(clock.getDelta(), 0.25);
    if (move) move();
    controls.update();
    motion.frame(dt);
    renderer.render(scene, camera);
  }
  function dispose() {
    if (model) {
      reshape = undefined;
      motion.setModel(null);
      scene.remove(model.scene);
      VRMUtils.deepDispose(model.scene);
      model = null;
    }
  }
  return {
    background(name) {
      environment = name;
      relight();
    },
    shade(next) {
      settings = next;
      relight();
      // Preview continuous edits directly on the loaded MToon uniforms. The
      // worker also bakes the matching settings into the next export.
      for (const m of model?.materials ?? []) {
        if (!m.isMToonMaterial) continue;
        const values = surface(m.name, settings);
        if (!values) continue;
        m.shadeColorFactor.fromArray(values.shadeColorFactor);
        m.shadingShiftFactor = values.shadingShiftFactor;
        m.shadingToonyFactor = values.shadingToonyFactor;
        if (m.outlineWidthMode === "worldCoordinates")
          m.outlineWidthFactor = values.outlineWidthFactor;
      }
    },
    reshape(body, settings) {
      return reshape?.(body, settings);
    },
    async show(bytes, first, isCurrent, editable, source) {
      const ticket = ++revision;
      const gltf = await loader.parseAsync(bytes.buffer, "");
      if (ticket !== revision || !isCurrent()) {
        VRMUtils.deepDispose(gltf.scene);
        return;
      }
      if (!gltf.userData.vrm)
        throw Error("The selected file has no VRM avatar.");
      dispose();
      model = gltf.userData.vrm;
      if (source) reshape = liveSculpt(gltf, editable, source);
      chibi = gltf.parser.json.asset.extras?.mazatBuild === "Chibi";
      applyMazatStyle(model, gltf.parser.json);
      model.userData?.setPS2Light?.(settings);
      resize();
      scene.add(model.scene);
      motion.setModel(model, chibi);
      // Initialize MToon texture transforms and alpha cutouts even when paused.
      model.update(0);
      model.scene.traverse((mesh) => {
        if (mesh.isMesh) mesh.castShadow = true;
      });
      const bounds = new T.Box3().setFromObject(model.scene, true);
      ground.position.y = Math.max(-0.075, Math.min(0, bounds.min.y)) - 0.001;
      const oldHeight = height;
      height = new T.Box3().setFromObject(model.scene).max.y;
      if (first || Math.abs(oldHeight - height) > 0.07)
        cameraView(first ? "full" : frame, first);
      draw();
      renderer.setAnimationLoop(draw);
    },
    portrait(square = false) {
      const cam = new T.PerspectiveCamera(26, square ? 1 : 0.9, 0.01, 50);
      const focus = chibi ? 1.03 + earRoom() * 0.5 : height - 0.23;
      cam.position.set(0.17, focus + 0.02, 1.25 + earRoom() * 2.4);
      cam.lookAt(0, focus, 0);
      const ratio = renderer.getPixelRatio();
      renderer.setPixelRatio(1);
      const size = 360;
      renderer.setSize(square ? size : Math.round(size * 0.9), size, false);
      renderer.render(scene, cam);
      const url = canvas.toDataURL(square ? "image/png" : "image/webp", 0.9);
      renderer.setPixelRatio(ratio);
      resize();
      draw();
      return url;
    },
    cameraView,
    ...motion,
    pose() {
      motion.pose();
      cameraView();
    },
    toggle() {
      motion.toggle();
      cameraView();
    },
    rotate() {
      return (controls.autoRotate = !controls.autoRotate);
    },
    close() {
      move = null;
      revision++;
      renderer.setAnimationLoop(null);
      dispose();

      controls.autoRotate = false;
    },
  };
}
