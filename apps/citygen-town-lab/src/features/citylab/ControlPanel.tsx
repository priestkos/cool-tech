import { TOWN_CHARACTERS, type TownCharacter } from "citygen"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import type { CityLab } from "./useCityLab"
import type { CameraPreset } from "./CityViewport"

interface Props {
  lab: CityLab
  onCamera: (preset: CameraPreset) => void
  onFlyStart: () => void
  onFlyStop: () => void
  flyActive: boolean
}

const CHARACTER_LABELS: Record<TownCharacter, string> = {
  city: "City",
  crossroads: "Crossroads",
  hill: "Hill town",
  river: "River town",
  village: "Village",
}

export function ControlPanel({ lab, onCamera, onFlyStart, onFlyStop, flyActive }: Props) {
  const { settings, patch, setCharacter, randomizeSeed, timings } = lab

  return (
    <div className="space-y-5">
      <span className="text-muted-foreground text-xs">
        Generate {timings.generateMs.toFixed(1)} ms · mesh {timings.meshMs.toFixed(1)} ms
      </span>

      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[8rem] flex-1 space-y-1.5">
          <Label htmlFor="seed-input">Seed</Label>
          <Input
            id="seed-input"
            type="number"
            inputMode="numeric"
            value={settings.seed}
            onChange={(e) => patch({ seed: Number(e.target.value) || 1 })}
          />
        </div>
        <Button type="button" variant="secondary" onClick={randomizeSeed}>
          Random seed
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="character-select">Town character</Label>
        <Select
          value={settings.character}
          onValueChange={(v) => setCharacter(v as TownCharacter)}
        >
          <SelectTrigger id="character-select" className="w-full">
            <SelectValue>{CHARACTER_LABELS[settings.character]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {TOWN_CHARACTERS.map((c) => (
              <SelectItem key={c} value={c}>
                {CHARACTER_LABELS[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <SliderRow
        id="width"
        label="Width (m)"
        min={280}
        max={720}
        step={10}
        value={settings.width}
        onChange={(v) => patch({ width: v })}
      />
      <SliderRow
        id="depth"
        label="Depth (m)"
        min={240}
        max={620}
        step={10}
        value={settings.depth}
        onChange={(v) => patch({ depth: v })}
      />
      <SliderRow
        id="density"
        label="Density"
        min={0}
        max={1}
        step={0.02}
        value={settings.density}
        onChange={(v) => patch({ density: v })}
      />
      <SliderRow
        id="core"
        label="Downtown core"
        min={0}
        max={1}
        step={0.02}
        value={settings.core}
        onChange={(v) => patch({ core: v })}
      />
      <SliderRow
        id="curvy"
        label="Curvy suburbs"
        min={0}
        max={1}
        step={0.02}
        value={settings.curvy}
        onChange={(v) => patch({ curvy: v })}
      />
      <SliderRow
        id="culdesacs"
        label="Cul-de-sacs"
        min={0}
        max={1}
        step={0.02}
        value={settings.culdesacs}
        onChange={(v) => patch({ culdesacs: v })}
      />
      <SliderRow
        id="block"
        label="Block spacing"
        min={40}
        max={100}
        step={2}
        value={settings.block}
        onChange={(v) => patch({ block: v })}
      />
      <SliderRow
        id="irregular"
        label="Irregular grid"
        min={0}
        max={1}
        step={0.02}
        value={settings.irregular}
        onChange={(v) => patch({ irregular: v })}
      />

      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="cross-street">Cross main street</Label>
        <Switch
          id="cross-street"
          checked={settings.crossStreet}
          onCheckedChange={(v) => patch({ crossStreet: v })}
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="crossings">Zebra crossings</Label>
        <Switch
          id="crossings"
          checked={settings.crossings}
          onCheckedChange={(v) => patch({ crossings: v })}
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="trees">Trees</Label>
        <Switch id="trees" checked={settings.trees} onCheckedChange={(v) => patch({ trees: v })} />
      </div>

      <div className="space-y-2 border-t border-border pt-3">
        <p className="text-sm font-medium">Mesh layers (citygen slots)</p>
        <ToggleRow
          id="markings"
          label="Lane markings"
          checked={settings.mesh.laneMarkings}
          onChange={(v) => patch({ mesh: { ...settings.mesh, laneMarkings: v } })}
        />
        <ToggleRow
          id="sidewalks"
          label="Sidewalks"
          checked={settings.mesh.sidewalks}
          onChange={(v) => patch({ mesh: { ...settings.mesh, sidewalks: v } })}
        />
        <ToggleRow
          id="buildings-mesh"
          label="Buildings"
          checked={settings.mesh.buildings}
          onChange={(v) => patch({ mesh: { ...settings.mesh, buildings: v } })}
        />
        <ToggleRow
          id="zoning"
          label="Zoning overlay"
          checked={settings.showZoning}
          onChange={(v) => patch({ showZoning: v })}
        />
      </div>

      <div className="space-y-2 border-t border-border pt-3">
        <p className="text-sm font-medium">Camera</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => onCamera("orbit")}>
            Orbit
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => onCamera("top")}>
            Top-down
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => onCamera("street")}>
            Street level
          </Button>
          {flyActive ? (
            <Button type="button" size="sm" variant="secondary" onClick={onFlyStop}>
              Stop fly-through
            </Button>
          ) : (
            <Button type="button" size="sm" variant="secondary" onClick={onFlyStart}>
              Fly main road
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

function SliderRow({
  id,
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  id: string
  label: string
  min: number
  max: number
  step: number
  value: number
  onChange: (v: number) => void
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        <span className="text-muted-foreground text-xs tabular-nums">{value.toFixed(2)}</span>
      </div>
      <Slider
        id={id}
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(arr) => {
          const v = Array.isArray(arr) ? arr[0] : arr
          onChange(typeof v === "number" ? v : value)
        }}
      />
    </div>
  )
}

function ToggleRow({
  id,
  label,
  checked,
  onChange,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={id}>{label}</Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}