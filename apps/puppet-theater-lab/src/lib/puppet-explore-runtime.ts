import type { ExpressionId, GestureId, LoopId, PlaceId, PuppetId, TheatreId } from './lab-config'
import { buildPuppetSpec } from '../show/puppets.js'
import {
  Theatre,
  Sound,
  piece,
  glowDisc,
  S,
  Col,
  rng,
  humanoid,
  Puppet,
  EXPRESSIONS,
  mirrorPose,
  GESTURES,
  LOOPS,
} from '@puppet-kit/show.js'
import { place, PLACES } from '@puppet-kit/places.js'
import { markExploreStageReady } from './stage-ready'

export type ExploreConfig = {
  theatre: TheatreId
  place: PlaceId
  night: boolean
  puppet: PuppetId
  expression: ExpressionId
  gesture: GestureId | null
  loop: LoopId | null
  muted: boolean
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Kit = Record<string, any>

function buildKit(stage: Theatre, sound: Sound): Kit {
  const K: Kit = {
    stage,
    sound,
    S,
    Col,
    rng,
    piece,
    glowDisc,
    humanoid,
    Puppet,
    GESTURES,
    LOOPS,
    EXPRESSIONS,
    mirrorPose,
    pal: stage.theme.pal,
    theme: stage.theme,
    get W() {
      return stage.W
    },
    H: stage.H,
    flat: (o: unknown) => stage.flat(o),
    glow: (o: unknown) => stage.glow(o),
    backcloth: (f: unknown) => stage.backcloth(f),
    floor: (f: unknown) => stage.floor(f),
    puppet: (spec: unknown) => stage.add(spec instanceof Puppet ? spec : new Puppet(spec)),
    place: (kind: string, o?: Record<string, unknown>) => place(K, kind, o),
    ambient: (kind: string, o?: Record<string, unknown>) => stage.ambient(kind, o),
    PLACES,
    get horizon() {
      return stage.horizon
    },
  }
  return K
}

export class PuppetExploreRuntime {
  private mount: HTMLElement
  private stage: Theatre | null = null
  private sound: Sound | null = null
  private puppet: Puppet | null = null
  private raf = 0
  private last = 0
  private configKey = ''
  private lastGesture: GestureId | null = null
  private lastLoop: LoopId | null = null

  constructor(mount: HTMLElement) {
    this.mount = mount
  }

  sync(config: ExploreConfig) {
    const key = `${config.theatre}|${config.place}|${config.night}|${config.puppet}`
    if (key !== this.configKey) {
      this.rebuildWorld(config)
      this.configKey = key
      this.lastGesture = null
      this.lastLoop = null
    }
    if (!this.puppet || !this.sound) return

    if (config.muted !== !this.sound.on) this.sound.setOn(!config.muted)

    try {
      this.puppet.express(config.expression)
    } catch {
      /* missing expression plate on this puppet */
    }

    if (config.gesture && config.gesture !== this.lastGesture) {
      this.puppet.act(config.gesture)
      this.lastGesture = config.gesture
    }

    const loop = config.loop ?? null
    if (loop !== this.lastLoop) {
      this.puppet.loop(loop)
      this.lastLoop = loop
    }
  }

  private rebuildWorld(config: ExploreConfig) {
    this.stopLoop()
    if (this.stage) this.stage.dispose()
    this.mount.replaceChildren()
    this.mount.classList.add('pt-running')

    const stage = new Theatre({
      mount: this.mount,
      theme: config.theatre,
      seed: 11,
      w: 'auto',
      h: 13,
      frame: 'open',
    })
    const sound = new Sound({ ...stage.theme.music })
    sound.setOn(!config.muted)

    const K = buildKit(stage, sound)
    K.place(config.place, { night: config.night })

    const puppet = K.puppet(buildPuppetSpec(config.puppet, K))
    puppet.place(0, 0, 0)
    puppet.pose({ armL: -18, armR: 18, head: -4 })
    stage.curtain(true, true)
    for (let t = 0; t < 1.2; t += 1 / 30) stage.step(1 / 30)
    stage.render()
    markExploreStageReady(this.mount, true)

    this.stage = stage
    this.sound = sound
    this.puppet = puppet
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.frame)
    stage.step(1 / 60)
    stage.render()
  }

  private frame = (now: number) => {
    if (!this.stage) return
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000))
    this.last = now
    this.stage.step(dt)
    this.stage.render()
    this.raf = requestAnimationFrame(this.frame)
  }

  private stopLoop() {
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  readRenderer(): string | null {
    const canvas = this.mount.querySelector('canvas')
    if (!canvas) return null
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
    if (!gl) return null
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    if (!ext) return 'webgl (no debug info)'
    return gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) as string
  }

  dispose() {
    this.stopLoop()
    if (this.stage) this.stage.dispose()
    this.stage = null
    this.sound = null
    this.puppet = null
    this.mount.replaceChildren()
    this.configKey = ''
  }
}