import { MathUtils, Vector3 } from 'three/webgpu';

const FIELD_LIMIT = 10;
const WALK_SPEED = 2.35;
const RUN_SPEED = 4.5;
const LOOK_SENSITIVITY = 0.0038;
const MIN_PITCH = -1.32;
const MAX_PITCH = 1.32;
const MOVEMENT_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
const SHIFT_KEYS = ['ShiftLeft', 'ShiftRight'];

const VIEWS = {
  design: {
    camera: [0, 1.05, 5],
    target: [0, 0.42, 1.2],
    duration: 0.68,
  },
  near: {
    camera: [0, 0.54, 4],
    target: [0, 0.22, 2.7],
    duration: 0.58,
  },
  rows: {
    camera: [0, 5.85, 8.5],
    target: [0, 0.41, 2.45],
    duration: 0.9,
  },
  far: {
    camera: [0, 5.2, 8.5],
    target: [0, 0.55, -1],
    duration: 0.9,
  },
};

/**
 * Lightweight, demand-render friendly camera controls for the grass demo.
 * Mouse/touch drag looks around, the wheel dollies across the ground, and
 * WASD moves the camera over the height field (Shift runs).
 */
export function controls(camera, canvas, requestRender, heightAt = () => 0) {
  const viewTarget = new Vector3();
  const direction = new Vector3();
  const aimPoint = new Vector3();
  const movement = new Vector3();
  const forward = new Vector3();
  const right = new Vector3();
  const scratch = new Vector3();
  const keys = new Set();
  const win = canvas.ownerDocument?.defaultView ?? globalThis.window;
  const doc = canvas.ownerDocument ?? globalThis.document;

  let worldLimit = FIELD_LIMIT;
  let disposed = false;
  let pointerId = null;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let transition = null;
  let yaw = 0;
  let pitch = 0;
  let lookDistance = 3;
  let eyeOffset = 1.05;
  let targetOffset = 0.42;

  const previousCursor = canvas.style.cursor;
  const previousTouchAction = canvas.style.touchAction;
  const previousTabIndex = canvas.getAttribute('tabindex');

  const clamp = MathUtils.clamp;
  const ground = (x, z) => {
    const height = heightAt?.(x, z);
    return Number.isFinite(height) ? height : 0;
  };
  const render = () => {
    if (!disposed) requestRender?.();
  };

  function setTargetFromAngles() {
    const cosPitch = Math.cos(pitch);
    direction.set(
      Math.sin(yaw) * cosPitch,
      Math.sin(pitch),
      -Math.cos(yaw) * cosPitch,
    );
    aimPoint.copy(camera.position).addScaledVector(direction, lookDistance);
    targetOffset = aimPoint.y - ground(aimPoint.x, aimPoint.z);
    viewTarget.set(
      aimPoint.x,
      ground(aimPoint.x, aimPoint.z) + targetOffset,
      aimPoint.z,
    );
    camera.lookAt(viewTarget);
  }

  function readAnglesFromCamera() {
    camera.getWorldDirection(direction).normalize();
    yaw = Math.atan2(direction.x, -direction.z);
    pitch = Math.asin(clamp(direction.y, -1, 1));
    lookDistance = Math.max(0.35, camera.position.distanceTo(viewTarget));
  }

  function cancelTransition() {
    if (!transition) return;
    transition = null;
    readAnglesFromCamera();
  }

  function hasMoveInput() {
    return keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD');
  }

  function isEditable(element) {
    return Boolean(element?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(element?.tagName ?? ''));
  }

  function onKeyDown(event) {
    if (disposed || isEditable(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
    if (SHIFT_KEYS.includes(event.code)) {
      keys.add(event.code);
      render();
      return;
    }
    if (!MOVEMENT_KEYS.includes(event.code)) return;
    if (!event.repeat) {
      keys.add(event.code);
      cancelTransition();
    }
    event.preventDefault();
    render();
  }

  function onKeyUp(event) {
    if (!keys.delete(event.code)) return;
    render();
  }

  function onWindowBlur() {
    if (keys.size === 0) return;
    keys.clear();
    render();
  }

  function onPointerDown(event) {
    if (disposed || (event.pointerType !== 'touch' && event.button !== 0)) return;
    event.preventDefault();
    cancelTransition();
    canvas.focus?.({ preventScroll: true });
    pointerId = event.pointerId;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    canvas.style.cursor = 'grabbing';
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture may be unavailable in a synthetic or detached canvas.
    }
  }

  function onPointerMove(event) {
    if (disposed || event.pointerId !== pointerId) return;
    const dx = event.clientX - lastPointerX;
    const dy = event.clientY - lastPointerY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    yaw -= dx * LOOK_SENSITIVITY;
    pitch = clamp(pitch - dy * LOOK_SENSITIVITY, MIN_PITCH, MAX_PITCH);
    setTargetFromAngles();
    render();
  }

  function endPointer(event) {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    canvas.style.cursor = 'grab';
    render();
  }

  function onWheel(event) {
    if (disposed) return;
    event.preventDefault();
    cancelTransition();
    const dolly = clamp(event.deltaY * 0.0025, -1.8, 1.8);
    camera.getWorldDirection(direction).normalize();
    camera.position.x = clamp(camera.position.x + direction.x * dolly, -worldLimit, worldLimit);
    camera.position.z = clamp(camera.position.z + direction.z * dolly, -worldLimit, worldLimit);
    camera.position.y = ground(camera.position.x, camera.position.z) + eyeOffset;
    setTargetFromAngles();
    render();
  }

  function onContextMenu(event) {
    if (pointerId !== null) event.preventDefault();
  }

  function beginView(view) {
    const cameraPos = view.camera;
    const targetPos = view.target;
    const currentTarget = viewTarget;

    transition = {
      elapsed: 0,
      duration: view.duration,
      fromCameraX: camera.position.x,
      fromCameraZ: camera.position.z,
      fromEyeOffset: camera.position.y - ground(camera.position.x, camera.position.z),
      fromTargetX: currentTarget.x,
      fromTargetZ: currentTarget.z,
      fromTargetOffset: currentTarget.y - ground(currentTarget.x, currentTarget.z),
      toCameraX: cameraPos[0],
      toCameraZ: cameraPos[2],
      toEyeOffset: cameraPos[1],
      toTargetX: targetPos[0],
      toTargetZ: targetPos[2],
      toTargetOffset: targetPos[1],
    };
    render();
  }

  function update(dt) {
    if (disposed) return false;
    const delta = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);

    if (transition) {
      const state = transition;
      state.elapsed = Math.min(state.duration, state.elapsed + delta);
      const linear = state.duration > 0 ? state.elapsed / state.duration : 1;
      const t = linear * linear * (3 - 2 * linear);
      const cameraX = MathUtils.lerp(state.fromCameraX, state.toCameraX, t);
      const cameraZ = MathUtils.lerp(state.fromCameraZ, state.toCameraZ, t);
      const targetX = MathUtils.lerp(state.fromTargetX, state.toTargetX, t);
      const targetZ = MathUtils.lerp(state.fromTargetZ, state.toTargetZ, t);
      eyeOffset = MathUtils.lerp(state.fromEyeOffset, state.toEyeOffset, t);
      targetOffset = MathUtils.lerp(state.fromTargetOffset, state.toTargetOffset, t);

      camera.position.set(
        clamp(cameraX, -worldLimit, worldLimit),
        ground(cameraX, cameraZ) + eyeOffset,
        clamp(cameraZ, -worldLimit, worldLimit),
      );
      viewTarget.set(
        targetX,
        ground(targetX, targetZ) + targetOffset,
        targetZ,
      );
      camera.lookAt(viewTarget);

      if (linear >= 1) {
        transition = null;
        lookDistance = Math.max(0.35, camera.position.distanceTo(viewTarget));
        readAnglesFromCamera();
      }
      return true;
    }

    if (!hasMoveInput()) return false;

    const strafe = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    const advance = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
    movement.set(strafe, 0, advance).normalize();
    forward.set(Math.sin(yaw), 0, -Math.cos(yaw));
    right.set(Math.cos(yaw), 0, Math.sin(yaw));
    scratch.copy(right).multiplyScalar(movement.x).addScaledVector(forward, movement.z);

    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN_SPEED : WALK_SPEED;
    camera.position.x = clamp(camera.position.x + scratch.x * speed * delta, -worldLimit, worldLimit);
    camera.position.z = clamp(camera.position.z + scratch.z * speed * delta, -worldLimit, worldLimit);
    camera.position.y = ground(camera.position.x, camera.position.z) + eyeOffset;
    setTargetFromAngles();
    return true;
  }

  camera.position.x = clamp(camera.position.x, -worldLimit, worldLimit);
  camera.position.z = clamp(camera.position.z, -worldLimit, worldLimit);
  camera.position.y = ground(camera.position.x, camera.position.z) + eyeOffset;
  camera.getWorldDirection(direction).normalize();
  yaw = Math.atan2(direction.x, -direction.z);
  pitch = clamp(Math.asin(clamp(direction.y, -1, 1)), MIN_PITCH, MAX_PITCH);
  aimPoint.copy(camera.position).addScaledVector(direction, lookDistance);
  viewTarget.copy(aimPoint);
  targetOffset = viewTarget.y - ground(viewTarget.x, viewTarget.z);
  lookDistance = Math.max(0.35, camera.position.distanceTo(viewTarget));
  setTargetFromAngles();

  canvas.setAttribute('tabindex', canvas.getAttribute('tabindex') ?? '-1');
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('lostpointercapture', endPointer);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);
  win?.addEventListener('keydown', onKeyDown);
  win?.addEventListener('keyup', onKeyUp);
  win?.addEventListener('blur', onWindowBlur);

  return {
    update,
    view(name, instant = false) {
      const preset = typeof name === 'string' ? VIEWS[name] : name;
      if (!preset || disposed) return false;
      if (transition) cancelTransition();
      worldLimit = preset.limit ?? FIELD_LIMIT;
      beginView(preset);
      if (instant) {
        transition.elapsed = transition.duration;
        update(0);
      }
      return true;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      keys.clear();
      if (pointerId !== null) {
        try {
          canvas.releasePointerCapture(pointerId);
        } catch {
          // A released capture needs no further cleanup.
        }
      }
      pointerId = null;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', endPointer);
      canvas.removeEventListener('pointercancel', endPointer);
      canvas.removeEventListener('lostpointercapture', endPointer);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      win?.removeEventListener('keydown', onKeyDown);
      win?.removeEventListener('keyup', onKeyUp);
      win?.removeEventListener('blur', onWindowBlur);
      canvas.style.cursor = previousCursor;
      canvas.style.touchAction = previousTouchAction;
      if (previousTabIndex === null) canvas.removeAttribute('tabindex');
      else canvas.setAttribute('tabindex', previousTabIndex);
    },
    get walking() {
      return !disposed && hasMoveInput();
    },
  };
}
