import * as T from 'three/webgpu'
import { positionLocal } from 'three/tsl'
import {
  createGrass,
  createCrop,
  createBiome,
  biomeProfiles,
  vineyardProfile,
} from 'weedsjs'
import { labBackdrop } from './horizon.js'
import { controls } from './controls.js'
import { flowerStrip, labHeight, vineRows } from './plots.js'
import { createMeadowTuning } from './tuning-core.js'

const grassStyleIndex = { meadow: 0, painterly: 1, lawn: 2 }

const lighting = {
  sunset: {
    sky: 0xafceff,
    soil: 0xd9bfaf,
    ambient: 1.78,
    sun: 0xffce88,
    power: 4.15,
    direction: [0.118, 0.17, -1],
    fog: 0xc9a98c,
  },
  noon: {
    sky: 0xcdeaff,
    soil: 0xffe6b5,
    ambient: 1.94,
    sun: 0xfff0d4,
    power: 4.55,
    direction: [-0.74, 1.08, -0.24],
    fog: 0xb8ddef,
  },
}

function buildGround(heightAt) {
  const ground = new T.PlaneGeometry(42, 42, 216, 216).rotateX(-Math.PI / 2)
  const pos = ground.attributes.position
  const stretch = (x) => x + Math.sign(x) * Math.max(0, Math.abs(x) - 17) ** 3 * 0.64
  for (let i = 0; i < pos.count; i++) {
    const x = stretch(pos.getX(i))
    const z = stretch(pos.getZ(i))
    pos.setXYZ(i, x, heightAt(x, z), z)
  }
  ground.computeVertexNormals()
  return ground
}

/**
 * @param {HTMLElement} mount
 * @param {{
 *   forceWebGL?: boolean
 *   onStats?: (stats: object) => void
 *   onBackend?: (label: string) => void
 *   onError?: (message: string) => void
 * }} hooks
 */
export async function createMeadowRunner(mount, hooks = {}) {
  mount.replaceChildren()
  const heightAt = labHeight
  let labState = {
    collection: 'biome',
    biome: 'meadow',
    crop: 'maize',
    grassStyle: 'meadow',
    seed: 713,
    density: 100,
    windStrength: 48,
    windBearingDeg: 292,
    lod: 'design',
    ballX: 0,
    ballZ: 2.4,
    ballStrength: 0,
  }

  let forceWebGL = hooks.forceWebGL ?? false
  const renderer = new T.WebGPURenderer({ antialias: true, forceWebGL })
  const canvas = renderer.domElement
  canvas.className = 'absolute inset-0 h-full w-full touch-none'
  canvas.setAttribute('data-testid', 'meadow-canvas')
  mount.append(canvas)

  try {
    await renderer.init()
  } catch (err) {
    hooks.onError?.(String(err instanceof Error ? err.message : err))
    throw err
  }

  const reportBackend = () => {
    const label = renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2'
    hooks.onBackend?.(label)
    return label
  }
  reportBackend()

  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.autoClear = false
  renderer.info.autoReset = false

  const camera = new T.PerspectiveCamera(54, 1, 0.025, 110)
  const scene = new T.Scene()
  scene.background = new T.Color(0x264e68)
  scene.fog = new T.FogExp2(0xe6a16b, 0.034)

  const skyLight = new T.HemisphereLight()
  const sun = new T.DirectionalLight()
  scene.add(skyLight, sun, sun.target)
  sun.shadow.mapSize.set(1024, 1024)
  const radius = 25
  Object.assign(sun.shadow.camera, {
    left: -radius,
    right: radius,
    top: radius,
    bottom: -radius,
    near: 0.8,
    far: 180,
  })
  sun.shadow.camera.updateProjectionMatrix()

  const groundGeom = buildGround(heightAt)
  const soil = new T.Mesh(groundGeom, new T.MeshLambertNodeMaterial())
  const createSky = labBackdrop()
  const backdrop = createSky(0)
  scene.add(soil, backdrop)

  let field = null
  let tuning = null
  let view = 'design'
  let time = 0
  let last = 0
  let frame = 0
  let dirty = true

  const nav = controls(camera, canvas, () => requestRender(), heightAt)

  function requestRender() {
    dirty = true
    if (!frame) frame = requestAnimationFrame(draw)
  }

  function setLight(key = 'sunset') {
    const preset = lighting[key] ?? lighting.sunset
    createSky.paint(key)
    skyLight.color.set(preset.sky)
    skyLight.groundColor.set(preset.soil)
    skyLight.intensity = preset.ambient
    sun.color.set(preset.sun)
    sun.target.position.set(0, 0, 0)
    sun.position.fromArray(preset.direction).normalize().multiplyScalar(88)
    sun.intensity = preset.power
    scene.background.set(0x596977)
    scene.fog.color.set(preset.fog)
    scene.fog.density = 0.032
    requestRender()
  }
  setLight('sunset')

  function frameView(instant = false) {
    const map = {
      design: 'design',
      near: 'near',
      far: 'far',
    }
    nav.view(map[view] ?? 'design', instant)
  }

  function disposeField() {
    field?.dispose()
    field = null
  }

  function buildField() {
    disposeField()
    const options = {
      heightAt,
      quality: 1,
      seed: labState.seed,
      ...tuning.placement(),
    }

    if (labState.collection === 'biome') {
      field = createBiome({ ...options, biome: labState.biome })
    } else if (labState.collection === 'crop') {
      if (labState.crop === 'vineyard') {
        field = vineRows({ ...options, training: 'arch' })
      } else {
        field = createCrop({ ...options, species: labState.crop })
      }
    } else {
      const style = grassStyleIndex[labState.grassStyle] ?? 0
      field = createGrass({ ...options, style })
    }

    soil.material.dispose()
    soil.material = new T.MeshLambertNodeMaterial()
    soil.material.colorNode = field.groundColorNode(positionLocal.xz)
    scene.add(field.group)
  }

  function ensureTuning() {
    tuning = createMeadowTuning({
      collection: labState.collection,
      habitat: labState.biome,
      cropKey: labState.crop,
      seedDefaults: labState,
      onRebuild: rebuild,
      requestRender,
    })
    tuning.setDensity(labState.density)
  }

  function rebuild() {
    ensureTuning()
    buildField()
    frameView(true)
    resize()
    requestRender()
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio, 1.5)
    const width = Math.floor(mount.clientWidth * ratio)
    const height = Math.floor(mount.clientHeight * ratio)
    if (width < 2 || height < 2) return
    renderer.setSize(width, height, false)
    camera.aspect = mount.clientWidth / mount.clientHeight
    camera.updateProjectionMatrix()
    frameView(true)
    requestRender()
  }

  const ro = new ResizeObserver(() => resize())
  ro.observe(mount)

  const ball = new T.Mesh(
    new T.SphereGeometry(0.22, 20, 16),
    new T.MeshStandardNodeMaterial({ color: 0xe8c070, roughness: 0.35 }),
  )
  ball.castShadow = true
  scene.add(ball)

  function updateBallMesh() {
    const y = heightAt(labState.ballX, labState.ballZ) + 0.22
    ball.position.set(labState.ballX, y, labState.ballZ)
    ball.visible = labState.ballStrength > 0.02
  }

  function draw(now) {
    frame = 0
    const gap = now - last
    if (gap < 1000 / 60 - 0.4) {
      frame = requestAnimationFrame(draw)
      return
    }
    last = now
    const dt = Math.min(0.05, gap * 0.001)
    nav.update(dt)
    time += dt
    tuning?.update(dt, labState.windStrength, labState.windBearingDeg)
    updateBallMesh()

    const contact = {
      x: labState.ballX,
      z: labState.ballZ,
      strength: labState.ballStrength,
    }

    if (field) {
      tuning?.apply(field, 0)
      field.update(camera, time, tuning.wind, contact, false)
    }

    backdrop.position.copy(camera.position)
    backdrop.position.y -= Math.max(0, camera.position.y - 1) * 1.25

    renderer.clear()
    renderer.render(scene, camera)

    const { triangles } = renderer.info.render
    let instances = 0
    if (field?.group) {
      field.group.traverse((obj) => {
        if (obj.isInstancedMesh) instances += obj.count
      })
    }
    if (instances === 0) instances = triangles

    hooks.onStats?.({
      triangles,
      instances,
      calls: renderer.info.render.drawCalls,
      time,
    })

    dirty = false
    frame = requestAnimationFrame(draw)
  }

  ensureTuning()
  rebuild()
  frameView(true)
  requestRender()

  return {
    canvas,
    getState: () => ({ ...labState }),
    setState(patch) {
      const prev = { ...labState }
      labState = { ...labState, ...patch }
      if (
        prev.collection !== labState.collection ||
        prev.biome !== labState.biome ||
        prev.crop !== labState.crop ||
        prev.grassStyle !== labState.grassStyle ||
        prev.seed !== labState.seed ||
        prev.density !== labState.density
      ) {
        rebuild()
      } else {
        if (
          prev.density !== labState.density &&
          tuning
        ) {
          tuning.setDensity(labState.density)
          buildField()
        } else if (
          prev.windStrength !== labState.windStrength ||
          prev.windBearingDeg !== labState.windBearingDeg
        ) {
          tuning?.setWind(labState.windStrength, labState.windBearingDeg)
        }
        if (prev.lod !== labState.lod) {
          view = labState.lod
          frameView(true)
        }
        requestRender()
      }
    },
    setLod(next) {
      view = next
      labState.lod = next
      frameView(false)
      requestRender()
    },
    async setBackend(useWebGL) {
      if (useWebGL === forceWebGL) return reportBackend()
      forceWebGL = useWebGL
      hooks.onError?.('Backend switch requires remount')
      return reportBackend()
    },
    dispose() {
      cancelAnimationFrame(frame)
      ro.disconnect()
      nav.dispose?.()
      disposeField()
      renderer.dispose()
      canvas.remove()
      mount.replaceChildren()
    },
  }
}