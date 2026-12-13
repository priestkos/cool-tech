import { useEffect, useId, useMemo, useState, type ReactNode } from "react"
import { LazyDemoMount } from "./LazyDemoMount"
import { entries } from "@/lib/docs/index"
import { demoComponents } from "@/demos/registry"
import { DEMO_SLUG_BY_ENTRY_SLUG, GALLERY_GROUP_ORDER, type GalleryGroup } from "./gallery-groups"
import {
  DEFAULT_MATERIAL_LAB_STATE,
  applyMaterialLabState,
  type MaterialLabState,
} from "./fabric-tuning"

type Grouped = { group: GalleryGroup; items: typeof entries }

function groupEntries(): Grouped[] {
  const byGroup = new Map<GalleryGroup, typeof entries>()
  for (const g of GALLERY_GROUP_ORDER) byGroup.set(g, [])
  for (const entry of entries) {
    const g = entry.group as GalleryGroup
    if (!byGroup.has(g)) byGroup.set(g, [])
    byGroup.get(g)!.push(entry)
  }
  return GALLERY_GROUP_ORDER.map((group) => ({
    group,
    items: byGroup.get(group) ?? [],
  })).filter((g) => g.items.length > 0)
}

function LabSwitch({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  const id = useId()
  return (
    <label className="lab-switch" htmlFor={id}>
      <span>{label}</span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  )
}

function DemoShell({ slug, remountKey }: { slug: string; remountKey: string }) {
  const Demo = demoComponents[slug]
  if (!Demo) {
    return <p className="lab-missing">No demo module for {slug}.</p>
  }
  return (
    <DemoShellInner key={remountKey}>
      <LazyDemoMount>
        <Demo />
      </LazyDemoMount>
    </DemoShellInner>
  )
}

function DemoShellInner({ children }: { children: ReactNode }) {
  return (
    <div className="lab-demo-shell frame__slot">
      <div className="lab-demo-inner">{children}</div>
    </div>
  )
}

export function MaterialLabBoard() {
  const [state, setState] = useState<MaterialLabState>(DEFAULT_MATERIAL_LAB_STATE)
  const grouped = useMemo(() => groupEntries(), [])
  const remountKey = `${state.effects.fabric}-${state.effects.goo}-${state.theme}`

  useEffect(() => {
    applyMaterialLabState(document.documentElement, state)
  }, [state])

  const patch = (partial: Partial<MaterialLabState>) => setState((s) => ({ ...s, ...partial }))
  const patchEffects = (partial: Partial<MaterialLabState["effects"]>) =>
    setState((s) => ({ ...s, effects: { ...s.effects, ...partial } }))

  return (
    <div className="lab-root">
      <header className="lab-header">
        <MotionIntro />
        <aside className="lab-controls" aria-label="Material effect controls">
          <h2 className="lab-controls__title">Material controls</h2>
          <div className="lab-controls__grid">
            <LabSwitch
              label="Fabric motion"
              checked={state.effects.fabric}
              onChange={(fabric) => patchEffects({ fabric })}
            />
            <LabSwitch
              label="Dither texture"
              checked={state.effects.dither}
              onChange={(dither) => patchEffects({ dither })}
            />
            <LabSwitch label="Goo liquid" checked={state.effects.goo} onChange={(goo) => patchEffects({ goo })} />
            <LabSwitch
              label="Light theme"
              checked={state.theme === "light"}
              onChange={(on) => patch({ theme: on ? "light" : "dark" })}
            />
          </div>
          <label className="lab-range">
            <span>Cloth stiffness ({state.clothStiffness})</span>
            <input
              type="range"
              min={0}
              max={100}
              value={state.clothStiffness}
              onChange={(e) => patch({ clothStiffness: Number(e.target.value) })}
            />
          </label>
          <label className="lab-range">
            <span>Dither palette ({state.ditherPalette})</span>
            <input
              type="range"
              min={0}
              max={100}
              value={state.ditherPalette}
              onChange={(e) => patch({ ditherPalette: Number(e.target.value) })}
            />
          </label>
          <p className="lab-controls__note">
            Stiffness drives <code>ClothDrop.FOLD.followXY</code>. Dither drives{" "}
            <code>--fabric-fold-shade</code> and <code>--fabric-weave</code>. Map tiles are committed vectors (no
            runtime network).
          </p>
        </aside>
      </header>

      <main className="lab-gallery">
        {grouped.map(({ group, items }) => (
          <section key={group} className="lab-group">
            <h2 className="lab-group__title">{group}</h2>
            <ul className="lab-group__list">
              {items.map((entry) => {
                const demoSlug = DEMO_SLUG_BY_ENTRY_SLUG[entry.slug] ?? entry.slug
                return (
                  <li key={entry.slug} className="lab-card">
                    <h3 className="lab-card__title">{entry.title}</h3>
                    <p className="lab-card__desc">{entry.description}</p>
                    <DemoShell slug={demoSlug} remountKey={`${entry.slug}-${remountKey}`} />
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </main>
    </div>
  )
}

function MotionIntro() {
  return (
    <>
      <p className="lab-kicker">inkspireadi/fabric-kit · MIT · pin b90c00a</p>
      <h1 className="lab-title">Fabric Kit Material Lab</h1>
      <p className="lab-lede">
        Real vendored components: fabric cloth drops, Bayer dither shading, and SVG goo. Toggle the three effects and
        tune cloth sim + dither tokens from the real engines.
      </p>
    </>
  )
}