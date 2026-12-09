import { getShaderByName } from "shaders/registry"

export type PropControlSpec =
  | {
      kind: "range"
      name: string
      label: string
      group: string
      min: number
      max: number
      step: number
    }
  | { kind: "color"; name: string; label: string; group: string }
  | { kind: "checkbox"; name: string; label: string; group: string }
  | {
      kind: "select"
      name: string
      label: string
      group: string
      options: { label: string; value: string }[]
    }
  | { kind: "position"; name: string; label: string; group: string }
  | { kind: "number"; name: string; label: string; group: string }
  | { kind: "unsupported"; name: string; label: string; group: string; reason: string }

type UiMeta = {
  type?: string | string[]
  label?: string
  group?: string
  min?: number
  max?: number
  step?: number
  options?: { label: string; value: string }[]
}

function primaryUiType(type: UiMeta["type"]): string | undefined {
  if (Array.isArray(type)) {
    return type.find((t) => t !== "map") ?? type[0]
  }
  return type
}

export function listEditableProps(shaderName: string): PropControlSpec[] {
  const meta = getShaderByName(shaderName)
  if (!meta?.propsMetadata) return []
  const controls: PropControlSpec[] = []

  for (const [name, raw] of Object.entries(meta.propsMetadata)) {
    const spec = raw as { ui?: UiMeta; default?: unknown; description?: string }
    const ui = spec.ui ?? {}
    const label = ui.label ?? name
    const group = ui.group ?? "Props"
    const type = primaryUiType(ui.type)

    switch (type) {
      case "range":
        controls.push({
          kind: "range",
          name,
          label,
          group,
          min: ui.min ?? 0,
          max: ui.max ?? 1,
          step: ui.step ?? 0.01,
        })
        break
      case "color":
        controls.push({ kind: "color", name, label, group })
        break
      case "checkbox":
        controls.push({ kind: "checkbox", name, label, group })
        break
      case "select":
        controls.push({
          kind: "select",
          name,
          label,
          group,
          options: ui.options ?? [],
        })
        break
      case "position":
        controls.push({ kind: "position", name, label, group })
        break
      case "number":
        controls.push({ kind: "number", name, label, group })
        break
      default:
        if (type === "gradient-stops" || type === "origin" || type === "map") {
          controls.push({
            kind: "unsupported",
            name,
            label,
            group,
            reason: `Editor control type "${String(type)}" not exposed in this lab build`,
          })
        }
        break
    }
  }

  return controls
}

export function groupPropControls(controls: PropControlSpec[]): Map<string, PropControlSpec[]> {
  const map = new Map<string, PropControlSpec[]>()
  for (const c of controls) {
    const list = map.get(c.group) ?? []
    list.push(c)
    map.set(c.group, list)
  }
  return map
}