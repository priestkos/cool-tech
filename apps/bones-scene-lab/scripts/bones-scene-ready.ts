/** Wait until Bones iframe has left the loading splash and is drawing frames. */
export async function waitForBonesSceneReady(
  page: import('playwright').Page,
  opts?: { deadlineMs?: number; minFrames?: number },
): Promise<{ frames: number; splashGone: boolean }> {
  const deadline = Date.now() + (opts?.deadlineMs ?? 360_000)
  const minFrames = opts?.minFrames ?? 25

  while (Date.now() < deadline) {
    const st = await page.evaluate((min) => {
      const doc = document.querySelector('iframe')?.contentDocument
      const win = document.querySelector('iframe')?.contentWindow as
        | (Window & {
            bones?: {
              frames?: number
              stands?: () => boolean
              cover?: () => number
              perf?: () => { info?: { hz?: number }; frames?: { gap?: number }[] }
            }
          })
        | null
      const bones = win?.bones
      const splash = doc?.getElementById('w')
      const splashGone =
        !splash ||
        !splash.isConnected ||
        Number.parseFloat(win?.getComputedStyle(splash).opacity ?? '1') < 0.05
      const frames = bones?.frames ?? 0
      let fpsHint = 0
      try {
        const p = bones?.perf?.()
        const gaps = (p?.frames ?? []).map((f) => f.gap ?? 0).filter((g) => g > 0)
        if (gaps.length) fpsHint = 1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)
        else if (p?.info?.hz) fpsHint = p.info.hz
      } catch {
        /* ignore */
      }
      const ready =
        splashGone &&
        frames >= min &&
        (bones?.stands?.() === true || frames >= min + 10) &&
        (fpsHint > 0 || frames >= min + 15)
      return { frames, splashGone, ready, err: doc?.getElementById('m')?.textContent?.slice(0, 100) ?? '' }
    }, minFrames)

    if (/could not be loaded|GPU went away|no graphics/i.test(st.err)) {
      throw new Error(`Bones failed: ${st.err}`)
    }
    if (st.ready) return { frames: st.frames, splashGone: st.splashGone }
    await new Promise((r) => setTimeout(r, 3000))
  }
  throw new Error('Timed out waiting for Bones scene (splash clear + frames)')
}