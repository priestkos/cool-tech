export type WeatherState = {
  snow: number
  rain: number
  fog: number
}

export const WEATHER_PRESETS = {
  clear: { snow: 0, rain: 0, fog: 0 },
  drizzle: { snow: 0, rain: 0.35, fog: 0.6 },
  snowy: { snow: 0.4, rain: 0, fog: 0.8 },
} as const satisfies Record<string, WeatherState>

export function weatherForPreset(name: keyof typeof WEATHER_PRESETS): WeatherState {
  return { ...WEATHER_PRESETS[name] }
}

export function clampWeather(v: WeatherState): WeatherState {
  const clamp = (n: number) => Math.min(1, Math.max(0, n))
  return { snow: clamp(v.snow), rain: clamp(v.rain), fog: clamp(v.fog) }
}

export function weatherQueryParams(v: WeatherState): URLSearchParams {
  const p = new URLSearchParams()
  p.set('snow', String(v.snow))
  p.set('rain', String(v.rain))
  p.set('fog', String(v.fog))
  return p
}