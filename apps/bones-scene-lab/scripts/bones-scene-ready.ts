/** Wait until Bones iframe has left the loading splash and is drawing frames. */
export async function waitForBonesSceneReady(
  page: import('playwright').Page,
  opts?: { deadlineMs?: number; minFrames?: number; expectedSrcPart?: string },
): Promise<{ frames: number; splashGone: boolean }> {
  const deadline = Date.now() + (opts?.deadlineMs ?? 360_000)
  const minFrames = opts?.minFrames ?? 25
  const expectedSrcPart = opts?.expectedSrcPart ?? ''

  while (Date.now() < deadline) {
    const st = await page.evaluate(
      ({ min, expected }) => {
      const iframe = document.querySelector('iframe')
      const src = iframe?.src ?? ''
      if (expected && !src.includes(expected)) {
        return { frames: 0, splashGone: false, ready: false, err: '' }
      }
      const doc = iframe?.contentDocument
      const win = iframe?.contentWindow as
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
      const splashGone = !splash || !splash.isConnected
      const frames = bones?.frames ?? 0
      const ready = splashGone && frames >= min
      return { frames, splashGone, ready, err: doc?.getElementById('m')?.textContent?.slice(0, 100) ?? '' }
    },
      { min: minFrames, expected: expectedSrcPart },
    )

    if (/could not be loaded|GPU went away|no graphics/i.test(st.err)) {
      throw new Error(`Bones failed: ${st.err}`)
    }
    if (st.ready) return { frames: st.frames, splashGone: st.splashGone }
    await new Promise((r) => setTimeout(r, 3000))
  }
  throw new Error('Timed out waiting for Bones scene (splash clear + frames)')
}