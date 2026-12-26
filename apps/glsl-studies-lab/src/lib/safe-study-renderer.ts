import { StudyRenderer } from "./study-renderer"

export class SafeStudyRenderer {
  private readonly inner: StudyRenderer
  private loadToken = 0

  constructor(canvas: HTMLCanvasElement) {
    this.inner = new StudyRenderer(canvas)
    this.attachContextHandlers(canvas)
  }

  get gl() {
    return this.inner.gl
  }

  private attachContextHandlers(canvas: HTMLCanvasElement) {
    canvas.addEventListener(
      "webglcontextlost",
      (event) => {
        event.preventDefault()
        this.loadToken += 1
      },
      false,
    )
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        this.loadToken += 1
      },
      false,
    )
  }

  private assertLive() {
    const gl = this.inner.gl
    if (gl.isContextLost()) throw new Error("WebGL2 context lost")
  }

  private waitGpuIdle() {
    this.assertLive()
    const gl = this.inner.gl
    gl.flush()
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!fence) return
    gl.flush()
    const deadline = performance.now() + 4_000
    while (performance.now() < deadline) {
      const status = gl.clientWaitSync(fence, 0, 0)
      if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) break
      if (status === gl.TIMEOUT_EXPIRED || status === gl.WAIT_FAILED) break
    }
    gl.deleteSync(fence)
  }

  async load(source: string): Promise<number> {
    this.assertLive()
    this.waitGpuIdle()
    const token = ++this.loadToken
    try {
      this.inner.load(source)
    } catch (error) {
      if (this.inner.gl.isContextLost()) {
        throw new Error("WebGL2 context lost while compiling shader")
      }
      throw error
    }
    return token
  }

  draw(width: number, height: number, values: Record<string, unknown>, token: number) {
    if (token !== this.loadToken) return
    if (this.inner.gl.isContextLost()) return
    this.inner.draw(width, height, values)
  }

  isContextLost() {
    return this.inner.gl.isContextLost()
  }
}