import { useEffect, useMemo, useState } from "react"
import {
  readSystemReducedMotion,
  shouldReduceMotion,
  type MotionPolicy,
} from "./reduced-motion"

export function useMotionPolicy(userForceReduced: boolean): {
  policy: MotionPolicy
  reduceMotion: boolean
} {
  const [systemPrefersReduced, setSystemPrefersReduced] = useState(
    readSystemReducedMotion,
  )

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const onChange = () => setSystemPrefersReduced(mq.matches)
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [])

  const policy = useMemo<MotionPolicy>(
    () => ({ systemPrefersReduced, userForceReduced }),
    [systemPrefersReduced, userForceReduced],
  )

  return { policy, reduceMotion: shouldReduceMotion(policy) }
}