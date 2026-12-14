import labScene, { setSceneTheme } from '../show/lab-scene.js'
import { play } from '@puppet-kit/show.js'
import type { TheatreId } from './lab-config'

export type SceneApi = Awaited<ReturnType<typeof play>>

export class PuppetSceneRuntime {
  private mount: HTMLElement
  private api: SceneApi | null = null
  private autoplayOn = true

  constructor(mount: HTMLElement) {
    this.mount = mount
  }

  async start(theatre: TheatreId) {
    this.dispose()
    setSceneTheme(theatre)
    this.mount.classList.add('puppet-lab-scene')
    this.mount.dataset.stageFrame = 'scene'
    this.mount.dataset.stageReady = 'false'
    this.api = await play(labScene, { mount: this.mount })
    this.hideChrome()
    return this.api
  }

  private hideChrome() {
    const ui = this.mount.querySelector('.pt-ui')
    if (!ui) return
    const title = ui.querySelector('.pt-title:not(.pt-end)')
    const end = ui.querySelector('.pt-end')
    const hint = ui.querySelector('.pt-hint')
    const bar = ui.querySelector('.pt-bar')
    title?.classList.remove('pt-show')
    end?.classList.remove('pt-show')
    if (hint instanceof HTMLElement) hint.style.display = 'none'
    if (bar instanceof HTMLElement) bar.style.display = 'none'
  }

  begin() {
    if (!this.api) return
    this.api.sound.unlock()
    this.api.begin(0)
    this.mount.dataset.curtainOpen = 'pending'
    window.setTimeout(() => {
      this.mount.dataset.curtainOpen = 'true'
      this.mount.dataset.stageReady = 'true'
    }, 1400)
  }

  toggleAutoplay() {
    this.autoplayOn = !this.autoplayOn
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true }))
    return this.autoplayOn
  }

  setMuted(muted: boolean) {
    if (!this.api) return
    this.api.sound.setOn(!muted)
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
    if (this.api?.stage) this.api.stage.dispose()
    this.api = null
    this.mount.replaceChildren()
    this.mount.classList.remove('puppet-lab-scene')
  }
}