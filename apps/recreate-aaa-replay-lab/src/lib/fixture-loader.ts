import { fetchJson } from "./fetch-json"
import type { FidelityComponent } from "./replay-fidelity"
import { publicUrl } from "./public-url"

export type InputSample = {
  t: number
  axisX: number
  jump: boolean
}

export type FidelitySample = {
  t: number
  fidelity_metric: number
  fidelity_components: Record<FidelityComponent, number>
}

export type PipelineStageId = "capture" | "analysis" | "build" | "compare" | "fix"

export type PipelineStage = {
  id: PipelineStageId
  label: string
  status: "pending" | "running" | "done" | "mock"
  detail: string
}

export type LabFixture = {
  id: string
  title: string
  fps: number
  durationSeconds: number
  referenceVideo: string
  candidateVideo: string
  candidateOffset: number
  inputs: InputSample[]
  samples: FidelitySample[]
  pipeline: PipelineStage[]
}

function assertNumber(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`fixture.${field} must be a finite number`)
  }
  return value
}

function assertString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.length) {
    throw new Error(`fixture.${field} must be a non-empty string`)
  }
  return value
}

export function parseLabFixture(raw: unknown): LabFixture {
  if (!raw || typeof raw !== "object") throw new Error("fixture must be an object")
  const data = raw as Record<string, unknown>
  const inputs = data.inputs
  if (!Array.isArray(inputs) || inputs.length < 2) {
    throw new Error("fixture.inputs must be a non-empty array")
  }
  const parsedInputs: InputSample[] = inputs.map((item, index) => {
    if (!item || typeof item !== "object") throw new Error(`fixture.inputs[${index}] invalid`)
    const row = item as Record<string, unknown>
    return {
      t: assertNumber(row.t, `inputs[${index}].t`),
      axisX: assertNumber(row.axisX, `inputs[${index}].axisX`),
      jump: Boolean(row.jump),
    }
  })
  const samples = data.samples
  if (!Array.isArray(samples) || !samples.length) {
    throw new Error("fixture.samples must be a non-empty array")
  }
  const parsedSamples: FidelitySample[] = samples.map((item, index) => {
    if (!item || typeof item !== "object") throw new Error(`fixture.samples[${index}] invalid`)
    const row = item as Record<string, unknown>
    const components = row.fidelity_components as Record<string, unknown>
    return {
      t: assertNumber(row.t, `samples[${index}].t`),
      fidelity_metric: assertNumber(row.fidelity_metric, `samples[${index}].fidelity_metric`),
      fidelity_components: {
        structure: assertNumber(components.structure, `samples[${index}].structure`),
        edges: assertNumber(components.edges, `samples[${index}].edges`),
        colour: assertNumber(components.colour, `samples[${index}].colour`),
      },
    }
  })
  const pipeline = data.pipeline
  if (!Array.isArray(pipeline) || pipeline.length !== 5) {
    throw new Error("fixture.pipeline must list five stages")
  }
  return {
    id: assertString(data.id, "id"),
    title: assertString(data.title, "title"),
    fps: assertNumber(data.fps, "fps"),
    durationSeconds: assertNumber(data.durationSeconds, "durationSeconds"),
    referenceVideo: assertString(data.referenceVideo, "referenceVideo"),
    candidateVideo: assertString(data.candidateVideo, "candidateVideo"),
    candidateOffset: assertNumber(data.candidateOffset, "candidateOffset"),
    inputs: parsedInputs,
    samples: parsedSamples,
    pipeline: pipeline.map((stage, index) => {
      if (!stage || typeof stage !== "object") throw new Error(`fixture.pipeline[${index}] invalid`)
      const row = stage as Record<string, unknown>
      return {
        id: assertString(row.id, `pipeline[${index}].id`) as PipelineStageId,
        label: assertString(row.label, `pipeline[${index}].label`),
        status: assertString(row.status, `pipeline[${index}].status`) as PipelineStage["status"],
        detail: assertString(row.detail, `pipeline[${index}].detail`),
      }
    }),
  }
}

function resolveBundledMedia(mediaPath: string): string {
  if (mediaPath.startsWith("http://") || mediaPath.startsWith("https://")) return mediaPath
  return publicUrl(mediaPath)
}

export async function loadLabFixture(
  url = publicUrl("fixtures/lab-fixture.json"),
): Promise<LabFixture> {
  const fixture = parseLabFixture(await fetchJson<unknown>(url))
  return {
    ...fixture,
    referenceVideo: resolveBundledMedia(fixture.referenceVideo),
    candidateVideo: resolveBundledMedia(fixture.candidateVideo),
  }
}