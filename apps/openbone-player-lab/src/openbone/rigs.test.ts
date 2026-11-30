import { readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "bun:test"
import { parseDocument } from "@openbone/core"

import { RIG_LIST } from "./rigs"

const EXAMPLES = path.join(import.meta.dirname, "../../public/examples")

describe("rig contracts", () => {
  for (const rig of RIG_LIST) {
    test(`${rig.id}.obone matches the rig definition`, () => {
      const doc = parseDocument(readFileSync(path.join(EXAMPLES, `${rig.id}.obone`)))
      const machine = doc.stateMachines.find((entry) => entry.name === rig.stateMachine)
      expect(machine).toBeDefined()
      const animationNames = new Set(doc.animations.map((animation) => animation.name))
      for (const name of rig.animations) {
        expect(animationNames.has(name)).toBe(true)
      }
      const inputNames = new Set(machine?.inputs.map((input) => input.name))
      const declared = [
        ...rig.booleanInputs.map((input) => input.name),
        ...(rig.numberInputs ?? []).map((input) => input.name),
        ...rig.triggers.map((input) => input.name),
      ]
      for (const name of declared) {
        expect(inputNames.has(name)).toBe(true)
      }
    })
  }
})
