import {
  loadSculta,
  type ScultaEngine,
  type ScultaObservation,
} from "sculta-3d"
import type { FormaMeshInvariants } from "./forma-types"

const SCULTA_WASM_URL = `${import.meta.env.BASE_URL}sculta.wasm`

let enginePromise: Promise<ScultaEngine> | null = null

async function fetchWasm(): Promise<Uint8Array> {
  const response = await fetch(SCULTA_WASM_URL)
  if (!response.ok) {
    throw new Error(`Failed to fetch Sculta WASM (${response.status})`)
  }
  return new Uint8Array(await response.arrayBuffer())
}

export async function getFormaEngine(): Promise<ScultaEngine> {
  if (!enginePromise) {
    enginePromise = (async () => {
      const bytes = await fetchWasm()
      return loadSculta(bytes)
    })()
  }
  return enginePromise
}

export interface EvalResult {
  observation: ScultaObservation
  invariants: FormaMeshInvariants
  glb: Uint8Array
  png: Uint8Array
}

export async function evaluatePipeScript(code: string): Promise<EvalResult> {
  const engine = await getFormaEngine()
  const session = engine.createSession()
  try {
    const observation = session.eval(code, { strict: true, dialect: "pipe" })
    if (!observation.ok) {
      throw new Error(observation.text || "Sculta eval failed")
    }
    const invariants = session.invariants() as FormaMeshInvariants
    const glb = session.exportBytes("glb")
    const png = session.exportBytes("png", { size: 640 })
    return { observation, invariants, glb, png }
  } finally {
    session.free()
  }
}