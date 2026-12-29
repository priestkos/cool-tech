import type { EnvironmentId, FieldToggleId, FormOptionId, MaterialTypeId } from "./lab-catalog.ts"
import { ENVIRONMENT_OPTIONS, FIELD_TOGGLES, FORM_OPTIONS, MATERIAL_TYPES } from "./lab-catalog.ts"

const formSet = new Set<string>(FORM_OPTIONS.map((f) => f.id))
const materialSet = new Set<string>(MATERIAL_TYPES)
const envSet = new Set<string>(ENVIRONMENT_OPTIONS)
const fieldSet = new Set<string>(FIELD_TOGGLES.map((f) => f.id))

export function isFormOptionId(value: string): value is FormOptionId {
  return formSet.has(value)
}

export function isMaterialTypeId(value: string): value is MaterialTypeId {
  return materialSet.has(value)
}

export function isEnvironmentId(value: string): value is EnvironmentId {
  return envSet.has(value)
}

export function isFieldToggleId(value: string): value is FieldToggleId {
  return fieldSet.has(value)
}