import type { MotionPresetId } from "./motion-presets"

const easeExpo = [0.16, 1, 0.3, 1] as const
const easeReveal = [0.25, 0.1, 0.25, 1] as const

export function riseBlur(delay = 0, reduceMotion: boolean) {
  if (reduceMotion) {
    return {
      initial: { opacity: 1, y: 0, filter: "blur(0px)" },
      animate: { opacity: 1, y: 0, filter: "blur(0px)" },
      transition: { duration: 0 },
    }
  }
  return {
    initial: { opacity: 0, y: 28, filter: "blur(12px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    transition: { duration: 1.05, delay, ease: easeExpo },
  }
}

export function fadeDown(delay = 0, reduceMotion: boolean) {
  if (reduceMotion) {
    return {
      initial: { opacity: 1, y: 0 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0 },
    }
  }
  return {
    initial: { opacity: 0, y: -16 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.8, delay, ease: easeExpo },
  }
}

export function settleZoom(reduceMotion: boolean) {
  if (reduceMotion) {
    return {
      initial: { scale: 1 },
      animate: { scale: 1 },
      transition: { duration: 0 },
    }
  }
  return {
    initial: { scale: 1.08 },
    animate: { scale: 1 },
    transition: { duration: 1.8, ease: easeExpo },
  }
}

export function maskLine(delay = 0, reduceMotion: boolean) {
  if (reduceMotion) {
    return {
      initial: { y: "0%" },
      animate: { y: "0%" },
      transition: { duration: 0 },
    }
  }
  return {
    initial: { y: "110%" },
    animate: { y: "0%" },
    transition: { duration: 1.05, delay, ease: easeExpo },
  }
}

export function scrollReveal(delay = 0, reduceMotion: boolean) {
  if (reduceMotion) {
    return {
      initial: { opacity: 1, y: 0 },
      whileInView: { opacity: 1, y: 0 },
      viewport: { once: true, margin: "-10% 0px" },
      transition: { duration: 0 },
    }
  }
  return {
    initial: { opacity: 0, y: 30 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-10% 0px", amount: 0.15 },
    transition: { duration: 0.7, delay, ease: easeReveal },
  }
}

export function presetForId(
  preset: MotionPresetId,
  delay: number,
  reduceMotion: boolean,
) {
  switch (preset) {
    case "blur-rise":
      return riseBlur(delay, reduceMotion)
    case "type-mask":
      return maskLine(delay, reduceMotion)
    case "scroll-reveal":
      return scrollReveal(delay, reduceMotion)
    case "parallax":
      return riseBlur(delay * 0.5, reduceMotion)
    default: {
      const _exhaustive: never = preset
      return _exhaustive
    }
  }
}