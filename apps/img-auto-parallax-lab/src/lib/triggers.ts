export type TriggerToggles = {
  hover: boolean
  scroll: boolean
  gyro: boolean
}

/** Space-separated trigger attribute matching img-auto-parallax conventions. */
export function buildTriggerAttribute(toggles: TriggerToggles): string {
  const parts: string[] = []
  if (toggles.hover) parts.push("hover")
  if (toggles.scroll) parts.push("scroll")
  if (toggles.gyro) parts.push("gyro")
  if (parts.length === 0) return "manual"
  return parts.join(" ")
}

export function parseTriggerAttribute(value: string): TriggerToggles {
  const tokens = value.trim().toLowerCase().split(/\s+/)
  return {
    hover: tokens.includes("hover") || tokens.includes("both") || tokens.includes("auto"),
    scroll: tokens.includes("scroll") || tokens.includes("both") || tokens.includes("auto"),
    gyro: tokens.includes("gyro") || tokens.includes("auto"),
  }
}