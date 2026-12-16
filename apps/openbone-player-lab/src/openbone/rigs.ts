import { publicUrl } from "../lib/public-url"

export type RigId = "knight" | "walker" | "button"

export interface RigDef {
  id: RigId
  label: string
  src: string
  stateMachine: string
  animations: string[]
  booleanInputs: Array<{ name: string; label: string }>
  numberInputs?: Array<{
    name: string
    label: string
    min: number
    max: number
    step: number
    default: number
  }>
  triggers: Array<{ name: string; label: string }>
  pointerNote?: string
}

export const RIGS: Record<RigId, RigDef> = {
  knight: {
    id: "knight",
    label: "Knight",
    src: publicUrl("examples/knight.obone"),
    stateMachine: "knight",
    animations: ["idle", "walk", "attack", "salute"],
    booleanInputs: [{ name: "walk", label: "Walk" }],
    triggers: [
      { name: "attack", label: "Attack" },
      { name: "salute", label: "Salute" },
    ],
  },
  walker: {
    id: "walker",
    label: "Walker",
    src: publicUrl("examples/walker.obone"),
    stateMachine: "character",
    animations: ["idle", "walk", "jump"],
    booleanInputs: [{ name: "walk", label: "Walk" }],
    numberInputs: [
      { name: "speed", label: "Speed", min: 0, max: 2, step: 0.1, default: 1 },
    ],
    triggers: [{ name: "jump", label: "Jump" }],
  },
  button: {
    id: "button",
    label: "Button",
    src: publicUrl("examples/button.obone"),
    stateMachine: "ui",
    animations: [],
    booleanInputs: [],
    triggers: [],
    pointerNote: "Use the pointer on the artboard for hover and press (state machine ui).",
  },
}

export const RIG_LIST: RigDef[] = Object.values(RIGS)