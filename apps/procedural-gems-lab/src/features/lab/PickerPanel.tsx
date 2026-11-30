import type { ReactNode } from "react"
import { ENVIRONMENT_NAMES, SHAPES, SPECIES_KEYS } from "procedural-gems"
import { Download, Dice5 } from "lucide-react"
import { download, toPNG } from "procedural-gems/export"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { parseSeedInput } from "./seed"
import type { GemLabOptions } from "./types"

type Props = {
  options: GemLabOptions
  onPatch: (partial: Partial<GemLabOptions>) => void
  onRandomizeSeed: () => void
  exporting: boolean
  setExporting: (v: boolean) => void
}

export function PickerPanel({
  options,
  onPatch,
  onRandomizeSeed,
  exporting,
  setExporting,
}: Props) {
  async function exportPng() {
    setExporting(true)
    try {
      const blob = await toPNG({
        species: options.species,
        shape: options.shape,
        seed: options.seed,
        environment: options.environment,
        hue: options.hue,
        fire: options.fire,
        glow: options.glow,
        quality: "high",
        width: 1024,
        height: 1024,
      })
      const name = `${options.species}-${options.shape}-s${options.seed}.png`
      download(blob, name)
    } finally {
      setExporting(false)
    }
  }

  return (
    <Card className="w-full border-border/80 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Mineral / cut / seed</CardTitle>
        <CardDescription>
          Calls the real <code className="text-[10px]">Gem</code> constructor and{" "}
          <code className="text-[10px]">gem.set(...)</code>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="species" label="Species (26 minerals)">
            <select
              id="species"
              className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              value={options.species}
              onChange={(e) =>
                onPatch({ species: e.target.value as GemLabOptions["species"] })
              }
            >
              {SPECIES_KEYS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>

          <Field id="shape" label="Cut (10 shapes)">
            <select
              id="shape"
              className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              value={options.shape}
              onChange={(e) => onPatch({ shape: e.target.value as GemLabOptions["shape"] })}
            >
              {SHAPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field id="environment" label="Environment (built-in rig)">
          <select
            id="environment"
            className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
            value={options.environment}
            onChange={(e) =>
              onPatch({ environment: e.target.value as GemLabOptions["environment"] })
            }
          >
            {ENVIRONMENT_NAMES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </Field>

        <div className="flex flex-col gap-2">
          <Label htmlFor="seed">Seed (deterministic)</Label>
          <div className="flex gap-2">
            <Input
              id="seed"
              type="number"
              min={0}
              max={999_999_999}
              value={options.seed}
              onChange={(e) => onPatch({ seed: parseSeedInput(e.target.value) })}
              className="h-8"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Randomize seed"
              onClick={onRandomizeSeed}
            >
              <Dice5 className="size-4" />
            </Button>
          </div>
        </div>

        <Separator />

        <SliderRow
          id="hue"
          label="Hue shift"
          value={options.hue}
          min={-30}
          max={30}
          step={1}
          onChange={(hue) => onPatch({ hue })}
        />
        <SliderRow
          id="fire"
          label="Dispersion (fire)"
          value={options.fire}
          min={0}
          max={1}
          step={0.05}
          onChange={(fire) => onPatch({ fire })}
        />
        <SliderRow
          id="glow"
          label="Glow"
          value={options.glow}
          min={0}
          max={1}
          step={0.05}
          onChange={(glow) => onPatch({ glow })}
        />

        <Button type="button" disabled={exporting} onClick={() => void exportPng()} className="w-full">
          <Download className="size-4" />
          Export PNG (toPNG + download)
        </Button>
      </CardContent>
    </Card>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  )
}

function SliderRow({
  id,
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <Field id={id} label={`${label} (${value.toFixed(step < 1 ? 2 : 0)})`}>
        <Slider
          id={id}
          min={min}
          max={max}
          step={step}
          value={[value]}
          onValueChange={(v) => {
            const next = Array.isArray(v) ? v[0] : v
            if (typeof next === "number") onChange(next)
          }}
          aria-valuemin={min}
          aria-valuemax={max}
        />
      </Field>
    </div>
  )
}