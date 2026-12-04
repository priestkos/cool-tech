import { definePlayerElement } from "@openbone/player"

let registered = false

export function bootstrapOpenBone(): void {
  if (registered || customElements.get("openbone-player")) {
    registered = true
    return
  }
  definePlayerElement()
  registered = true
}