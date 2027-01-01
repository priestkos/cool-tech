import { useEffect, useMemo, useState } from "react"
import { Motion } from "@uispace/react"
import { useSpring } from "@uispace/react"
import { Dock } from "@/components/uispace/dock"
import { NumberTicker } from "@/components/uispace/number-ticker"
import { Magnetic } from "@/components/uispace/magnetic"
import { ProgressRing } from "@/components/uispace/progress-ring"
import { ChoroplethMap } from "@/components/uispace/choropleth-map"
import { GlobeMap } from "@/components/uispace/globe-map"
import type { DockItem } from "@uispace/core/dock"
import {
  lifeExpectancy,
  officeLinks,
  offices,
  worldCountries,
  worldLand,
} from "@/data/maps-data"
import { applySpringTuning, defaultSpring, type SpringTuning } from "@/lib/spring-tuning"
import { clearOwnProp, useWebComponentProps } from "@/lib/web-component-props"

const dockItems: DockItem[] = [
  { id: "spring", label: "Spring", icon: "🌀", color: "#7c3aed" },
  { id: "map", label: "Maps", icon: "🗺️", color: "#0ea5e9" },
  { id: "dock", label: "Dock", icon: "📎", color: "#22c55e" },
  { id: "ticker", label: "Ticker", icon: "🔢", color: "#f59e0b" },
  { id: "ring", label: "Ring", icon: "⭕", color: "#ec4899" },
]

function SpringSlider({
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (v: number) => void
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="flex justify-between text-zinc-300">
        <span>{label}</span>
        <span className="font-mono text-zinc-400">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-violet-500"
      />
    </label>
  )
}

type UsDock = HTMLElement & { items: DockItem[] }
type UsNumberTicker = HTMLElement & { value: number }
type UsProgressRing = HTMLElement & { value: number }
type UsChoropleth = HTMLElement & {
  geo: typeof worldCountries
  data: typeof lifeExpectancy
  label: string
}
type UsMagnetic = HTMLElement & { strength: number }
type UsGlobe = HTMLElement & {
  geo: typeof worldLand
  markers: typeof offices
  arcs: typeof officeLinks
  list: boolean
}

function WebDock({ items }: { items: DockItem[] }) {
  const ref = useWebComponentProps<UsDock>(
    "us-dock",
    (el) => {
      clearOwnProp(el, "items")
      el.items = items
    },
    [items],
  )
  return <us-dock ref={ref as never} />
}

function WebNumberTicker({ value }: { value: number }) {
  const ref = useWebComponentProps<UsNumberTicker>(
    "us-number-ticker",
    (el) => {
      clearOwnProp(el, "value")
      el.value = value
    },
    [value],
  )
  return <us-number-ticker ref={ref as never} />
}

function WebProgressRing({ value }: { value: number }) {
  const ref = useWebComponentProps<UsProgressRing>(
    "us-progress-ring",
    (el) => {
      clearOwnProp(el, "value")
      el.value = value
    },
    [value],
  )
  return <us-progress-ring ref={ref as never} />
}

function WebChoropleth() {
  const ref = useWebComponentProps<UsChoropleth>(
    "us-choropleth-map",
    (el) => {
      clearOwnProp(el, "geo")
      clearOwnProp(el, "data")
      clearOwnProp(el, "label")
      el.geo = worldCountries
      el.data = lifeExpectancy
      el.label = "Life expectancy (years)"
    },
    [],
  )
  return <us-choropleth-map ref={ref as never} class="map-panel" />
}

function WebMagnetic() {
  const ref = useWebComponentProps<UsMagnetic>(
    "us-magnetic",
    (el) => {
      clearOwnProp(el, "strength")
      el.strength = 0.35
    },
    [],
  )
  return (
    <us-magnetic ref={ref as never}>
      <button
        type="button"
        className="rounded-full bg-sky-600 px-5 py-2 text-sm font-medium text-white"
      >
        Magnetic (WC)
      </button>
    </us-magnetic>
  )
}

function WebGlobe() {
  const ref = useWebComponentProps<UsGlobe>(
    "us-globe-map",
    (el) => {
      for (const key of ["geo", "markers", "arcs", "list"] as const) {
        clearOwnProp(el, key)
      }
      el.geo = worldLand
      el.markers = offices
      el.arcs = officeLinks
      el.list = true
    },
    [],
  )
  return <us-globe-map ref={ref as never} class="map-panel" />
}

export default function App() {
  const [tuning, setTuning] = useState<SpringTuning>(defaultSpring)
  const [forceReduced, setForceReduced] = useState(false)
  const [tickerValue, setTickerValue] = useState(128_456)
  const [ringValue, setRingValue] = useState(62)
  const spring = useSpring(0, { response: 0.45, damping: 0.72 })

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute("data-us", "")
    applySpringTuning(root, tuning, forceReduced)
    if (forceReduced) root.setAttribute("data-force-reduced-motion", "true")
    else root.removeAttribute("data-force-reduced-motion")
  }, [tuning, forceReduced])

  useEffect(() => {
    void spring.set(1)
    const id = window.setInterval(() => {
      const buf = new Uint32Array(2)
      crypto.getRandomValues(buf)
      setTickerValue((v) => v + ((buf[0]! % 400) - 120))
      setRingValue((v) => Math.min(100, Math.max(8, v + ((buf[1]! % 17) - 6))))
    }, 2400)
    return () => window.clearInterval(id)
  }, [spring])

  const transition = useMemo(
    () => ({
      type: "spring" as const,
      stiffness: tuning.stiffness,
      damping: tuning.damping,
      mass: tuning.mass,
    }),
    [tuning],
  )

  return (
    <div className="mx-auto max-w-6xl px-4 py-8" data-us="">
      <header className="mb-8 space-y-2">
        <p className="text-xs uppercase tracking-widest text-violet-400">uispace 0.4.0</p>
        <h1 className="text-3xl font-semibold text-zinc-50">Motion Lab</h1>
        <p className="max-w-2xl text-zinc-400">
          Spring physics sliders tune <code className="text-zinc-300">--us-motion-scale</code> and{" "}
          <code className="text-zinc-300">--us-motion-bounce</code> across React and Web Component
          adapters. Maps use bundled Natural Earth TopoJSON — fully offline.
        </p>
      </header>

      <section className="mb-10 grid gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 md:grid-cols-2 lg:grid-cols-4">
        <SpringSlider
          label="Stiffness"
          min={60}
          max={400}
          step={5}
          value={tuning.stiffness}
          onChange={(stiffness) => setTuning((t) => ({ ...t, stiffness }))}
        />
        <SpringSlider
          label="Damping"
          min={4}
          max={32}
          step={1}
          value={tuning.damping}
          onChange={(damping) => setTuning((t) => ({ ...t, damping }))}
        />
        <SpringSlider
          label="Mass"
          min={0.4}
          max={2.5}
          step={0.1}
          value={tuning.mass}
          onChange={(mass) => setTuning((t) => ({ ...t, mass }))}
        />
        <label className="flex items-center gap-3 rounded-xl border border-zinc-700 bg-zinc-950/50 px-4 py-3 text-sm">
          <input
            type="checkbox"
            aria-label="Force reduced motion"
            checked={forceReduced}
            onChange={(e) => setForceReduced(e.target.checked)}
            className="size-4 rounded accent-violet-500"
          />
          <span>
            Force reduced motion
            <span className="block text-xs text-zinc-500">Overrides springs for live comparison</span>
          </span>
        </label>
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <article className="space-y-4 rounded-2xl border border-zinc-800 p-5">
          <h2 className="text-lg font-medium text-zinc-100">React adapters</h2>
          <div className="flex flex-col items-center gap-6">
            <Dock items={dockItems} onSelect={() => undefined} />
            <div className="flex flex-wrap items-center justify-center gap-6">
              <NumberTicker value={tickerValue} />
              <ProgressRing value={ringValue} />
              <Magnetic strength={0.35}>
                <button
                  type="button"
                  className="rounded-full bg-violet-600 px-5 py-2 text-sm font-medium text-white"
                >
                  Magnetic
                </button>
              </Magnetic>
            </div>
            <Motion
              as="div"
              className="h-14 w-14 rounded-2xl bg-gradient-to-br from-violet-500 to-sky-500 shadow-lg"
              initial={{ scale: 0.85, opacity: 0.6 }}
              animate={{ scale: 1, opacity: 1, rotate: spring.state.value * 12 }}
              transition={transition}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <ChoroplethMap
              geo={worldCountries}
              data={lifeExpectancy}
              label="Life expectancy (years)"
              steps={5}
              className="map-panel min-h-[280px]"
            />
            <GlobeMap
              geo={worldLand}
              markers={offices}
              arcs={officeLinks}
              list
              className="map-panel min-h-[280px]"
            />
          </div>
        </article>

        <article className="space-y-4 rounded-2xl border border-zinc-800 p-5">
          <h2 className="text-lg font-medium text-zinc-100">Web Components</h2>
          <p className="text-sm text-zinc-500">
            Registry adapters from uispace{" "}
            <code className="text-zinc-400">256bfc6b</code> (v0.4.0), tags{" "}
            <code className="text-zinc-400">us-*</code>.
          </p>
          <div className="flex flex-col items-center gap-6">
            <WebDock items={dockItems} />
            <div className="flex flex-wrap items-center justify-center gap-6">
              <WebNumberTicker value={tickerValue} />
              <WebProgressRing value={ringValue} />
              <WebMagnetic />
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <WebChoropleth />
            <WebGlobe />
          </div>
        </article>
      </div>
    </div>
  )
}