import type { LensKey } from "./lens-catalog"
import { defaultFocusForSubject } from "./scene-layout"

export type CaptureBridge = {
  setLensKey: (key: LensKey) => void
  setFocus: (metres: number) => void
  focusSubject: (subject: "sphere" | "cube" | "torus") => void
  focusDepths: Record<"sphere" | "cube" | "torus", number>
}

declare global {
  interface Window {
    __ufoLab?: CaptureBridge
  }
}

export function registerCaptureBridge(api: CaptureBridge): void {
  if (new URLSearchParams(window.location.search).get("capture") !== "1") return
  window.__ufoLab = api
}

export const CAPTURE_FOCUS_DEPTHS = {
  sphere: defaultFocusForSubject("sphere"),
  cube: defaultFocusForSubject("cube"),
  torus: defaultFocusForSubject("torus"),
} as const