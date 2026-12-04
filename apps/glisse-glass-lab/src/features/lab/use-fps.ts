import { useEffect, useState } from "react"

/** Rolling FPS from real requestAnimationFrame callbacks. */
export function useFps(): number {
  const [fps, setFps] = useState(0)

  useEffect(() => {
    let frames = 0
    let lastReport = performance.now()
    let handle = 0

    const tick = (now: number) => {
      frames += 1
      const elapsed = now - lastReport
      if (elapsed >= 500) {
        setFps(Math.round((frames * 1000) / elapsed))
        frames = 0
        lastReport = now
      }
      handle = requestAnimationFrame(tick)
    }

    handle = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(handle)
  }, [])

  return fps
}