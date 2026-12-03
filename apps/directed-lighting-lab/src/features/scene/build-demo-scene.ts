import * as THREE from "three/webgpu"

export type DemoSceneObjects = {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  buildings: THREE.Group
  crate: THREE.Mesh
  lamp: THREE.PointLight
}

/** Plain game scene before directed-lighting (mirrors upstream demo/dropin.js). */
export function buildDemoScene(): DemoSceneObjects {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000)
  camera.position.set(7, 4, 9)
  camera.lookAt(0, 1, 0)

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardMaterial({ color: 0x8a8a80, roughness: 0.9 })
  )
  ground.rotation.x = -Math.PI / 2
  ground.name = "ground"
  scene.add(ground)

  const buildings = new THREE.Group()
  buildings.name = "buildings"
  const wall = new THREE.MeshStandardMaterial({ color: 0xb8a48c, roughness: 0.8 })
  const left = new THREE.Mesh(new THREE.BoxGeometry(3, 5, 3), wall)
  left.position.set(-4, 2.5, -3)
  const right = new THREE.Mesh(new THREE.BoxGeometry(3, 7, 3), wall)
  right.position.set(3, 3.5, -5)
  buildings.add(left, right)
  scene.add(buildings)

  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x9a6a3a, roughness: 0.7 })
  )
  crate.name = "crate"
  crate.position.set(0, 0.5, 1)
  scene.add(crate)

  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 32, 16),
    new THREE.MeshStandardMaterial({ color: 0x3a6ab0, roughness: 0.4 })
  )
  ball.name = "ball"
  ball.position.set(-1.8, 0.6, 2)
  scene.add(ball)

  const sun = new THREE.DirectionalLight(0xfff4e8, 2.2)
  sun.position.set(8, 12, 6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  scene.add(sun)

  const fill = new THREE.AmbientLight(0x8899aa, 0.35)
  scene.add(fill)

  const lamp = new THREE.PointLight(0xffc880, 80)
  lamp.name = "lamp"
  lamp.position.set(1.5, 1.5, 2.5)
  scene.add(lamp)

  return { scene, camera, buildings, crate, lamp }
}