import {
  bevelBox,
  createProceduralStudioHDRI,
  createScene,
  plane,
  sphere,
  torus,
} from '@gelatin/engine'
import type { MaterialDesc } from './material-presets'
import { compileMaterialPreset } from './material-presets'
import type { MaterialPresetId, ScenePresetId } from './lab-types'
import {
  buildConstraintStudioNodes,
  solveConstraintStudio,
  type ConstraintToggleState,
} from './constraints-lab'

export interface BuiltLabScene {
  scene: ReturnType<typeof createScene>
  meshRef: string | null
  material: MaterialDesc
  meshBuffersSource: { positions: Float32Array; normals: Float32Array } | null
}

export function buildSceneForPreset(
  preset: ScenePresetId,
  materialId: MaterialPresetId,
  displacement: boolean,
  constraintToggles: ConstraintToggleState,
  time = 0,
): BuiltLabScene {
  const material = compileMaterialPreset(materialId, displacement)
  const env = {
    hdri: createProceduralStudioHDRI(256, 128, { exposure: 1.05 }),
    exposure: 1,
  }
  const scene = createScene(env, { time })

  switch (preset) {
    case 'water': {
      const mesh = plane(12, 12, 96, 96)
      scene.add('water-plane', mesh, material, { pos: [0, 0, 0] })
      return {
        scene,
        meshRef: 'water-plane',
        material,
        meshBuffersSource: {
          positions: Float32Array.from(mesh.positions),
          normals: Float32Array.from(mesh.normals),
        },
      }
    }
    case 'studio': {
      const mat = compileMaterialPreset('studio-proc', false)
      scene.add('hero-sphere', sphere(1, 48, 32), mat, { pos: [0, 1, 0] })
      scene.add('torus', torus(0.55, 0.18, 36, 18), mat, { pos: [-1.6, 0.55, 0.4], rot: [25, 15, 0] })
      scene.add('box', bevelBox(1.2, 0.8, 1.2, 0.08), mat, { pos: [1.5, 0.5, -0.5] })
      scene.add('floor', plane(8, 8, 2, 2), compileMaterialPreset('flat-plane', false), {
        pos: [0, 0, 0],
      })
      return { scene, meshRef: null, material: mat, meshBuffersSource: null }
    }
    case 'terrain': {
      const mesh = plane(14, 14, 80, 80)
      scene.add('terrain', mesh, material, { pos: [0, 0, 0] })
      scene.add('terrain-rim', plane(16, 16, 2, 2), compileMaterialPreset('flat-plane', false), {
        pos: [0, -0.05, 0],
      })
      return {
        scene,
        meshRef: 'terrain',
        material,
        meshBuffersSource: {
          positions: Float32Array.from(mesh.positions),
          normals: Float32Array.from(mesh.normals),
        },
      }
    }
    case 'constraints': {
      const solved = solveConstraintStudio(constraintToggles)
      const proc = compileMaterialPreset('studio-proc', false)
      const mute = compileMaterialPreset('flat-plane', false)
      scene.add('floor', plane(6, 6, 1, 1), mute, { pos: [0, 0, 0] })
      for (const node of solved.nodeList) {
        if (node.id === 'floor') continue
        const pos = node.pos ?? [0, 0, 0]
        if (node.radius != null) {
          scene.add(node.id, sphere(node.radius, 32, 24), proc, { pos })
        } else if (node.size) {
          scene.add(
            node.id,
            bevelBox(node.size[0], node.size[1], node.size[2], 0.05),
            proc,
            { pos },
          )
        }
      }
      return { scene, meshRef: null, material: proc, meshBuffersSource: null }
    }
    default: {
      const _exhaustive: never = preset
      return _exhaustive
    }
  }
}

export function constraintLayoutSummary(toggles: ConstraintToggleState) {
  const solved = solveConstraintStudio(toggles)
  const conflicts = solved.conflicts ?? []
  return {
    nodes: solved.nodeList,
    errors: conflicts.filter((c: { severity?: string }) => c.severity === 'error'),
    warnings: [...(solved.diagnostics ?? []), ...conflicts.filter((c: { severity?: string }) => c.severity !== 'error')],
  }
}

export function initialNodesForDebug() {
  return buildConstraintStudioNodes()
}