import * as T from 'three'
import {
  createWeather,
  createWeatherSky,
  createPrecipitation,
  createWeatherSound,
  presets,
  createSquall,
  createLightning,
  createStormFront,
} from '../../vendor/allweatherjs/src/index.js'
import { makeMaterials } from '../../vendor/allweatherjs/demo/plant.js'
import { gust } from '../../vendor/allweatherjs/demo/squall.js'
import { moments } from '../../vendor/allweatherjs/demo/start.js'
import { createLabRunoffProbe } from '../lib/runoff-probe'
import { wetnessReadoutFromState } from '../lib/storm-lab-state'
import { stereoPanFromFlash, thunderArrivalDelaySeconds } from '../lib/thunder'

function unit(seed) {
  seed = Math.imul(seed ^ (seed >>> 16), 0x7feb352d)
  seed = Math.imul(seed ^ (seed >>> 15), 0x846ca68b)
  return ((seed ^ (seed >>> 16)) >>> 0) / 4294967296
}

export async function createStormLabRunner(mount, options = {}) {
  const {
    forceWebGL = false,
    onBackend = () => {},
    onReadout = () => {},
    onThunder = () => {},
    onError = (message) => console.error(message),
  } = options

  const canvas = document.createElement('canvas')
  canvas.className = 'h-full w-full touch-none'
  canvas.setAttribute('data-testid', 'storm-canvas')
  canvas.setAttribute('aria-label', 'Storm valley. Drag to look around.')
  canvas.tabIndex = 0
  mount.replaceChildren(canvas)

  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(52, 1, 0.08, 40_000)
  const right = new T.Vector3()
  camera.position.set(0, 52, 0)
  camera.rotation.order = 'YXZ'

  let renderer
  let sky
  let squall
  let precipitation
  let valley
  let lightning
  let weather
  let audio
  let audioContext
  let audioActive = false
  let playing = true
  let rate = 1
  let quality = 'medium'
  let theme = 'autumn'
  let stormFront
  let disposed = false
  let dirty = true
  let ro
  let previous
  let deadline
  const runoffProbe = createLabRunoffProbe()
  const mixSound = {}
  const seed = moments.autumn.seed

  function homeYaw() {
    const shot = moments[theme]
    return (shot?.yaw ?? 0) + Math.max(0, 1.39 - innerWidth / Math.max(1, innerHeight)) * 0.266
  }

  function homePitch() {
    return moments[theme]?.pitch ?? 0.19
  }

  function placeCamera() {
    const yaw = homeYaw()
    camera.aspect = Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight)
    camera.near = 0.08
    camera.fov = camera.aspect < 1 ? 63 : 52
    camera.position.set(0, 52, 0)
    camera.rotation.set(homePitch(), yaw, 0, 'YXZ')
    camera.updateProjectionMatrix()
    valley?.place(theme, camera, yaw, quality)
  }

  function createSimulation(season, { frontSeconds = null } = {}) {
    lightning?.dispose()
    lightning = undefined
    theme = season
    const moment = moments[season]
    const start = { ...presets[moment.preset], ...moment.weather }
    const front =
      frontSeconds === null
        ? stormFront
        : createStormFront({ seed: moment.seed })
    let seeking = frontSeconds !== null && frontSeconds !== undefined
    weather = createWeather({
      preset: start,
      seed: moment.seed,
      hour: moment.hour,
      north: moment.north,
      stormFront: front,
      day: moment.day,
      transition: 1.55,
      season: moment.season,
      timeScale: 6,
      flashes: true,
      onLightning: (flash) => {
        if (!audioActive || seeking) return
        flash.y = Math.min(flash.y, Math.max(camera.position.y, valley?.groundAt(flash.x, flash.z) ?? 0))
        right.setFromMatrixColumn(camera.matrixWorld, 0)
        const arrival = audio.lightning(flash, camera.position, right)
        const pan = stereoPanFromFlash(flash, camera.position, right)
        const distance = T.MathUtils.clamp(
          Math.hypot(flash.x - camera.position.x, flash.z - camera.position.z),
          0,
          100_000,
        )
        onThunder({
          distance,
          pan,
          arrival,
          expectedDelay: thunderArrivalDelaySeconds(distance),
        })
      },
    })
    for (const key of ['leafWater', 'wetness', 'snowCover']) {
      if (moment[key] !== undefined) weather.state[key] = moment[key]
    }
    if (seeking) weather.update(frontSeconds, camera.position)
    stormFront = weather.stormFront
    dirty = true
  }

  function particles(level) {
    const frozen = weather.state.snow > weather.state.rain
    const next = createPrecipitation({
      scene,
      quality: level,
      groundAt: valley.groundAt,
      seed: 182,
      snowDensity: frozen ? 6 : 1,
    })
    squall.attach(next.group)
    precipitation?.dispose()
    precipitation = next
  }

  async function initRenderer() {
    const compact = Math.min(innerWidth, innerHeight) < 760
    if (!forceWebGL && navigator.gpu) {
      const adapter = await navigator.gpu.requestAdapter({ featureLevel: 'compatibility' }).catch(() => null)
      if (adapter) {
        let candidate
        try {
          const { WebGPURenderer } = await import('three/webgpu')
          candidate = new WebGPURenderer({ canvas: canvas.cloneNode(), antialias: !compact })
          await candidate.init()
          if (candidate.backend.isWebGPUBackend) {
            canvas.replaceWith(candidate.domElement)
            mount.replaceChildren(candidate.domElement)
            renderer = candidate
          }
        } catch (error) {
          console.warn('WebGPU init failed; falling back to WebGL.', error)
        }
        if (!renderer && candidate?.initialized) candidate.dispose()
      }
    }
    if (!renderer) {
      const { WebGLRenderer } = await import('../../vendor/allweatherjs/demo/webgl.js')
      renderer = new WebGLRenderer({ canvas, antialias: !compact, powerPreference: 'high-performance' })
    }
    const label = renderer.isWebGPURenderer ? 'WebGPU' : 'WebGL 2'
    canvas.dataset.renderer = label.toLowerCase().replace(' ', '-')
    onBackend(label)
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.846
  }

  async function bootValley() {
    const [native, post, plant] = await Promise.all([
      renderer.isWebGPURenderer ? import('../../vendor/allweatherjs/demo/valley-gpu.js') : null,
      renderer.isWebGPURenderer ? import('../../vendor/allweatherjs/demo/lens-gpu.js') : null,
      makeMaterials(renderer),
    ])
    const { createValley } = await import('../../vendor/allweatherjs/demo/valley.js')
    valley?.dispose()
    valley = createValley(scene, sky, native?.valleyMaterial, renderer, post?.gpuMaterial, plant)
    particles(quality)
    placeCamera()
  }

  function resize() {
    if (!renderer) return
    const width = Math.max(1, mount.clientWidth)
    const height = Math.max(1, mount.clientHeight)
    const ratio = Math.min(devicePixelRatio, quality === 'high' ? 1.5 : 1.25)
    renderer.setDrawingBufferSize(width, height, ratio)
    placeCamera()
    dirty = true
  }

  function draw(dt) {
    if (disposed || !weather) return
    const steps = Math.max(1, Math.ceil(dt / 0.1))
    const tick = dt / steps
    let state
    for (let i = 0; i < steps; i++) {
      state = weather.update(tick, camera.position)
      if (!state.passage) gust(state, theme)
      squall.advect(state, tick)
      if (i === steps - 1) break
      precipitation.update(camera, state, tick)
    }
    sky.update(state, quality)
    valley.update(state, camera, theme)
    precipitation.update(camera, state, tick)
    squall.update(camera, state, theme, quality)
    runoffProbe.update(state, tick)
    const readout = wetnessReadoutFromState(weather.state, runoffProbe.count)
    onReadout(readout)
  if (!disposed && (state.passage || state.strike || (lightning && state.storm > 0.15))) {
      lightning ??= createLightning({
        scene,
        seed: moments[theme]?.channel ?? moments[theme]?.seed ?? seed,
        groundAt: valley.groundAt,
      })
      lightning.update(camera, state)
    } else if (lightning) {
      lightning.dispose()
      lightning = undefined
    }
    if (audio && audioActive) {
      right.setFromMatrixColumn(camera.matrixWorld, 0)
      const p = state.passage
      mixSound.gust = p?.gust ?? 0
      mixSound.windPan = p
        ? p.weight *
          (state.windX * right.x + state.windZ * right.z) /
          Math.max(0.001, Math.hypot(state.windX, state.windZ))
        : 0
      audio.update(Object.assign(mixSound, state))
    }
    valley.frame(camera, state, theme)
    dirty = false
    return state
  }

  function animate(now) {
    if (document.hidden || disposed || (!dirty && !playing)) {
      previous = deadline = undefined
      return
    }
    if (previous !== undefined && now < deadline - 0.5) return
    const dt = previous === undefined ? 0 : Math.min(0.1, (now - previous) * 0.001)
    const interval = 1000 / 60
    deadline = previous === undefined || now - deadline > interval ? now + interval : deadline + interval
    previous = now
    draw(playing ? dt * rate : 0)
  }

  try {
    await initRenderer()
    createSimulation('autumn')
    sky = await createWeatherSky({ scene, renderer, camera })
    squall = await createSquall(renderer)
    await bootValley()
    resize()
    ro = new ResizeObserver(() => resize())
    ro.observe(mount)
    requestAnimationFrame(() => {
      resize()
      draw(0)
    })
    const activeCanvas = renderer.domElement
    let dragLook
    activeCanvas.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary) return
      activeCanvas.setPointerCapture(e.pointerId)
      dragLook = { x: e.clientX, y: e.clientY }
    })
    activeCanvas.addEventListener('pointermove', (e) => {
      if (!dragLook || !activeCanvas.hasPointerCapture(e.pointerId)) return
      const gain = 1.48 / innerHeight
      const dx = gain * (e.clientX - dragLook.x)
      const dy = gain * (e.clientY - dragLook.y)
      camera.rotation.y += dx
      camera.rotation.x = T.MathUtils.clamp(camera.rotation.x + dy, -0.66, 1.43)
      dirty = true
      dragLook.x = e.clientX
      dragLook.y = e.clientY
    })
    activeCanvas.addEventListener('lostpointercapture', () => {
      dragLook = undefined
    })

    renderer.setAnimationLoop(animate)
    draw(0)
  } catch (error) {
    onError(error instanceof Error ? error.message : String(error))
    throw error
  }

  const api = {
    get rendererLabel() {
      return renderer?.isWebGPURenderer ? 'WebGPU' : 'WebGL 2'
    },
    setSeason(season) {
      stormFront = null
      createSimulation(season)
      particles(quality)
      sky.invalidateHistory()
      placeCamera()
      dirty = true
    },
    setControls({ windMps, precipPercent, snowMode }) {
      const precip = precipPercent / 100
      const patch = snowMode
        ? { speed: windMps, snow: precip, rain: 0, storm: 0 }
        : { speed: windMps, rain: precip, storm: Math.min(1, precip * 0.85 + 0.05) }
      weather.set(patch, { immediate: true })
      if (snowMode !== weather.state.snow > weather.state.rain) particles(quality)
      dirty = true
    },
    scrubStormFront(seconds) {
      if (!stormFront) stormFront = createStormFront({ seed: moments[theme].seed })
      weather.setStormFront(stormFront)
      weather.update(seconds, camera.position)
      sky.invalidateHistory()
      playing = false
      dirty = true
      return stormFront.sample(seconds, camera.position.x, camera.position.z, {})
    },
    clearStormFront() {
      weather.setStormFront(null)
      stormFront = null
      playing = true
      dirty = true
    },
    playStormFront(fromSeconds = 0) {
      stormFront = createStormFront({ seed: moments[theme].seed })
      weather.setStormFront(stormFront)
      weather.update(fromSeconds, camera.position)
      playing = true
      dirty = true
    },
    async enableAudio() {
      if (!audioContext) audioContext = new AudioContext()
      await audioContext.resume()
      if (!audio) {
        const voice = createWeatherSound(audioContext, { seed: 7, volume: 0.72 })
        await voice.play(weather.state)
        audio = voice
      }
      audioActive = true
      audio.mute(false)
      dirty = true
    },
    triggerLightning() {
      const s = weather.state
      s.storm = Math.max(s.storm, 0.92)
      weather.set({ storm: s.storm, rain: Math.max(s.rain, 0.75) }, { immediate: true })
      const index = s.flash.id + 1
      const k = seed + 11 * index
      const a = 2 * Math.PI * unit(k + 1)
      const radius = 420 + 1590 * unit(k + 2)
      const flash = {
        x: camera.position.x + radius * Math.sin(a),
        z: camera.position.z - radius * Math.cos(a),
        y: 385 + unit(k + 3) * 197,
        strength: s.storm * (0.62 + 0.38 * unit(k + 4)),
        time: s.time,
        id: index,
      }
      Object.assign(s.flash, flash)
      weather.update(0, camera.position)
      if (audioActive && audio) {
        right.setFromMatrixColumn(camera.matrixWorld, 0)
        const arrival = audio.lightning(flash, camera.position, right)
        onThunder({
          distance: Math.hypot(flash.x - camera.position.x, flash.y - camera.position.y, flash.z - camera.position.z),
          pan: stereoPanFromFlash(flash, camera.position, right),
          arrival,
          expectedDelay: thunderArrivalDelaySeconds(
            Math.hypot(flash.x - camera.position.x, flash.y - camera.position.y, flash.z - camera.position.z),
          ),
        })
      }
      dirty = true
    },
    getReadout() {
      return wetnessReadoutFromState(weather.state, runoffProbe.count)
    },
    getPassage() {
      return weather.state.passage
    },
    look(dx, dy) {
      camera.rotation.y += dx
      camera.rotation.x = T.MathUtils.clamp(camera.rotation.x + dy, -0.66, 1.43)
      dirty = true
    },
    dispose() {
      if (disposed) return
      disposed = true
      ro?.disconnect()
      renderer.setAnimationLoop(null)
      lightning?.dispose()
      squall?.dispose()
      precipitation?.dispose()
      valley?.dispose()
      sky?.dispose()
      audio?.dispose()
      audioContext?.close()
      renderer.dispose()
    },
  }

  return api
}