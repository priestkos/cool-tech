/** Camera times (seconds) that showcase distinct sun / lighting setups on the upstream flight path. */
export const SUN_ANGLE_PRESETS = [
  {
    id: "dawn",
    label: "Low dawn sun",
    description: "Morning glint on the ocean with a fixed low sun.",
    time: 2.5,
  },
  {
    id: "scatter",
    label: "Scatter wipe (12s)",
    description: "Direct vs neural comparison sweep on the scatter shot.",
    time: 12,
    enableTourWipe: true,
  },
  {
    id: "high-sun",
    label: "High sun shadows",
    description: "Stationary frame with strong blue shadows on the water.",
    time: 20.2,
  },
  {
    id: "sunset",
    label: "Moving sunset",
    description: "Long shadows as the sun travels during the silver shot.",
    time: 22,
  },
] as const

export type SunPresetId = (typeof SUN_ANGLE_PRESETS)[number]["id"]