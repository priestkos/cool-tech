import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three"

export type RecreationScene = {
  renderer: WebGLRenderer
  scene: Scene
  camera: PerspectiveCamera
  player: Mesh
  resize: (width: number, height: number) => void
  dispose: () => void
}

export function createRecreationScene(canvas: HTMLCanvasElement): RecreationScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  const scene = new Scene()
  scene.background = new Color("#0b1220")
  const camera = new PerspectiveCamera(50, 1, 0.1, 100)
  camera.position.set(0, 2.2, 5.5)
  camera.lookAt(0, 0.6, 0)
  scene.add(new AmbientLight(0xffffff, 0.55))
  const key = new DirectionalLight(0x9fd7ff, 1.1)
  key.position.set(3, 6, 4)
  scene.add(key)
  const floor = new Mesh(
    new BoxGeometry(8, 0.2, 4),
    new MeshStandardMaterial({ color: "#1a2a3f" }),
  )
  floor.position.y = -0.1
  scene.add(floor)
  const goal = new Mesh(
    new BoxGeometry(0.35, 0.35, 0.35),
    new MeshStandardMaterial({ color: "#ff8a5c" }),
  )
  goal.position.set(2.4, 0.3, 0)
  scene.add(goal)
  const player = new Mesh(
    new BoxGeometry(0.55, 0.55, 0.55),
    new MeshStandardMaterial({ color: "#58d6ff" }),
  )
  player.position.y = 0.35
  scene.add(player)
  return {
    renderer,
    scene,
    camera,
    player,
    resize(width: number, height: number) {
      renderer.setSize(width, height, false)
      camera.aspect = width / Math.max(height, 1)
      camera.updateProjectionMatrix()
    },
    dispose() {
      renderer.dispose()
      floor.geometry.dispose()
      ;(floor.material as MeshStandardMaterial).dispose()
      goal.geometry.dispose()
      ;(goal.material as MeshStandardMaterial).dispose()
      player.geometry.dispose()
      ;(player.material as MeshStandardMaterial).dispose()
    },
  }
}

export function applyRecreationInput(
  player: Mesh,
  axisX: number,
  jump: boolean,
  t: number,
) {
  player.position.x = axisX * 2.2
  player.position.y = 0.35 + (jump ? 0.45 : 0) + Math.max(0, Math.sin(t * 5) * 0.04)
  player.rotation.y = axisX * 0.6
}