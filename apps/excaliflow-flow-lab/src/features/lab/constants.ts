export const FLOW_MODES = [
  { id: "comets", label: "Comets", icon: "☄" },
  { id: "pulses", label: "Pulses", icon: "◎" },
  { id: "neon", label: "Neon", icon: "⚡" },
  { id: "dashed", label: "Stream", icon: "⋯" },
] as const

export type FlowModeId = (typeof FLOW_MODES)[number]["id"]

export const FLOW_SPEEDS = ["0.6", "1", "1.8"] as const