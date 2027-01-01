import { defineDock } from "@/components/uispace-web/dock"
import { defineNumberTicker } from "@/components/uispace-web/number-ticker"
import { defineMagnetic } from "@/components/uispace-web/magnetic"
import { defineProgressRing } from "@/components/uispace-web/progress-ring"
import { defineChoroplethMap } from "@/components/uispace-web/choropleth-map"
import { defineGlobeMap } from "@/components/uispace-web/globe-map"

let registered = false

export function registerUispaceWebComponents() {
  if (registered) return
  registered = true
  defineDock()
  defineNumberTicker()
  defineMagnetic()
  defineProgressRing()
  defineChoroplethMap()
  defineGlobeMap()
}