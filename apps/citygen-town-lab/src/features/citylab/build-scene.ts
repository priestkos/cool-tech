import {
  buildBuildingMeshes,
  buildGround,
  buildRoadMeshes,
  buildTreeMeshes,
  type CityData,
} from "citygen"
import {
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Path,
  Shape,
  ShapeGeometry,
} from "three"
import type { LabMeshToggles } from "./defaults"
import { districtColor } from "@/lib/zoning"

const MARKING_SLOTS = new Set(["paint"])
const SIDEWALK_SLOTS = new Set(["walk", "concrete"])

export function buildCityGroup(
  city: CityData,
  mesh: LabMeshToggles,
  drawTrees: boolean,
): Group {
  const group = new Group()
  group.name = "city"
  group.add(buildGround(city, undefined, true))
  const roads = buildRoadMeshes(city, undefined, true)
  for (const child of roads.children) {
    const name = child.name
    if (!mesh.laneMarkings && MARKING_SLOTS.has(name)) continue
    if (!mesh.sidewalks && SIDEWALK_SLOTS.has(name)) continue
    group.add(child)
  }
  if (mesh.buildings) {
    group.add(buildBuildingMeshes(city.buildings, undefined, true))
  }
  if (drawTrees && city.trees.length) {
    group.add(buildTreeMeshes(city.trees, undefined, true))
  }
  return group
}

export function buildZoningOverlay(city: CityData): Group {
  const overlay = new Group()
  overlay.name = "zoning-overlay"
  for (const block of city.blocks) {
    const outline = block.shape.outline
    if (outline.length < 3) continue
    const shape = new Shape()
    shape.moveTo(outline[0][0], -outline[0][1])
    for (let i = 1; i < outline.length; i++) {
      shape.lineTo(outline[i][0], -outline[i][1])
    }
    const geometry = new ShapeGeometry(shape)
    geometry.rotateX(-Math.PI / 2)
    const material = new MeshBasicMaterial({
      color: districtColor(block),
      transparent: true,
      opacity: 0.72,
      side: DoubleSide,
      depthWrite: false,
      depthTest: false,
    })
    const mesh = new Mesh(geometry, material)
    mesh.position.y = 0.35
    mesh.renderOrder = 20
    overlay.add(mesh)
  }
  return overlay
}

export function disposeObject3D(root: Group) {
  root.traverse((obj) => {
    const mesh = obj as Mesh
    if (mesh.geometry) mesh.geometry.dispose()
    const mat = mesh.material
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
    else if (mat) mat.dispose()
  })
}

export function flyPathFromLayout(city: CityData): Path {
  const roads = city.layout.roads
  let main = roads.find((r) => r.road.class === "main")
  if (!main) {
    main = roads.reduce((a, b) => (b.samples.length > a.samples.length ? b : a), roads[0])
  }
  const path = new Path()
  const samples = main?.samples ?? []
  if (!samples.length) return path
  path.moveTo(samples[0].x, -samples[0].z)
  for (let i = 1; i < samples.length; i++) {
    path.lineTo(samples[i].x, -samples[i].z)
  }
  return path
}