import { ClothDrop } from "@/lib/fabricui/cloth-drop"
import { ensureGooFilters } from "@/lib/fabricui/goo"
import {
  type MaterialLabState,
  ditherPaletteTokens,
  stiffnessToFollowXY,
} from "./fabric-tuning-params"

export type { EffectFlags, MaterialLabState } from "./fabric-tuning-params"
export {
  DEFAULT_MATERIAL_LAB_STATE,
  ditherPaletteTokens,
  stiffnessToFollowXY,
  themeAttribute,
} from "./fabric-tuning-params"

let fabricMotionEnabled = true
let motionPatchInstalled = false

export function setFabricMotionEnabled(enabled: boolean): void {
  fabricMotionEnabled = enabled
}

export function installFabricMotionQueryPatch(): void {
  if (motionPatchInstalled || typeof window === "undefined") return
  motionPatchInstalled = true
  const real = window.matchMedia.bind(window)
  window.matchMedia = (query: string): MediaQueryList => {
    const mql = real(query)
    if (!query.includes("prefers-reduced-motion")) return mql
    return new Proxy(mql, {
      get(target, prop, receiver) {
        if (prop === "matches") return !fabricMotionEnabled || target.matches
        const value = Reflect.get(target, prop, receiver)
        return typeof value === "function" ? value.bind(target) : value
      },
    })
  }
}

export function applyMaterialLabState(root: HTMLElement, state: MaterialLabState): void {
  installFabricMotionQueryPatch()
  setFabricMotionEnabled(state.effects.fabric)

  if (state.theme === "light") root.setAttribute("data-theme", "light")
  else root.removeAttribute("data-theme")

  ClothDrop.FOLD.followXY = stiffnessToFollowXY(state.clothStiffness)

  const { foldShade, weave } = ditherPaletteTokens(state.ditherPalette, state.effects.dither)
  root.style.setProperty("--fabric-fold-shade", String(foldShade))
  root.style.setProperty("--fabric-weave", String(weave))

  root.toggleAttribute("data-lab-goo-off", !state.effects.goo)
  if (state.effects.goo) ensureGooFilters()
  else document.querySelector("[data-fabric-goo]")?.remove()
}