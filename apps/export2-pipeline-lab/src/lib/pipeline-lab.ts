import {
  wasmDiffBytes,
  wasmInspectBytes,
  wasmProcessBytes,
  type WasmProcessResult,
} from "@/export2/export2Wasm"
import { getSampleAssets, type SampleAsset } from "@/export2/samples"
import type { AssetInspection, Format, Operation } from "@/export2/types"

export const BUNDLED_SAMPLE_IDS = [
  "sample-svg",
  "sample-png",
  "sample-glb",
  "sample-ase",
] as const

export type BundledSampleId = (typeof BUNDLED_SAMPLE_IDS)[number]

export interface PipelineToggles {
  stripHiddenLayers: boolean
  recolorBrandRed: boolean
  resizeTo512: boolean
}

function blobPart(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

export const DEFAULT_TOGGLES: PipelineToggles = {
  stripHiddenLayers: true,
  recolorBrandRed: true,
  resizeTo512: true,
}

export function bundledSamples(): SampleAsset[] {
  const all = getSampleAssets()
  const allow = new Set<string>(BUNDLED_SAMPLE_IDS)
  return all.filter((s) => allow.has(s.id))
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes(",") ? b64.split(",")[1] : b64
  const bin = atob(clean.trim())
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i)
  }
  return out
}

export function sampleToBytes(sample: SampleAsset): Uint8Array {
  return base64ToBytes(sample.bytesBase64)
}

export function buildPipelineOps(toggles: PipelineToggles): Operation[] {
  const ops: Operation[] = []
  if (toggles.stripHiddenLayers) {
    ops.push({ op: "strip-layers", target: { mode: "hidden" } })
  }
  if (toggles.recolorBrandRed) {
    ops.push({
      op: "recolor",
      from: "#e11d48",
      to: "#1d4ed8",
      tolerance: 0.12,
      target_name: null,
    })
    ops.push({
      op: "recolor",
      from: "#ff2424",
      to: "#2563eb",
      tolerance: 0.12,
      target_name: null,
    })
  }
  if (toggles.resizeTo512) {
    ops.push({ op: "resize", width: 512, height: null, mode: "fit" })
  }
  return ops
}

export function defaultTargetFormat(inspection: AssetInspection): Format {
  if (inspection.kind === "palette") return "gpl"
  if (inspection.kind === "model3d") return "glb"
  if (inspection.format === "svg" || inspection.kind === "vector") return "png"
  if (inspection.export_targets.includes("png")) return "png"
  return inspection.format
}

export function exportFileName(sourceName: string, outputFormat: Format): string {
  const base = sourceName.replace(/\.[^.]+$/, "") || "export"
  return `${base}-pipeline.${outputFormat}`
}

export interface InspectState {
  fileName: string
  bytes: Uint8Array
  inspection: AssetInspection
  previewUrl: string | null
}

export async function inspectBytes(
  bytes: Uint8Array,
  fileName: string,
): Promise<InspectState> {
  const { inspection, previewPng } = await wasmInspectBytes(bytes, fileName)
  let previewUrl: string | null = null
  if (previewPng && previewPng.length > 0) {
    const blob = new Blob([blobPart(previewPng)], { type: "image/png" })
    previewUrl = URL.createObjectURL(blob)
  } else if (inspection.format === "svg") {
    const blob = new Blob([blobPart(bytes)], { type: "image/svg+xml" })
    previewUrl = URL.createObjectURL(blob)
  }
  return { fileName, bytes, inspection, previewUrl }
}

export interface ProcessPreview {
  beforeUrl: string | null
  afterUrl: string | null
  heatmapUrl: string | null
  result: Omit<WasmProcessResult, "outputBase64"> & { outputBytesRaw: Uint8Array }
}

const IMAGE_PREVIEW_FORMATS = new Set<Format>(["png", "svg", "jpeg", "webp", "gif"])

function previewUrlFromBase64(b64: string | null): string | null {
  if (!b64) return null
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i)
  }
  return URL.createObjectURL(new Blob([blobPart(bytes)], { type: "image/png" }))
}

export async function runPipeline(params: {
  bytes: Uint8Array
  fileName: string
  toggles: PipelineToggles
  targetFormat?: Format | null
}): Promise<ProcessPreview> {
  const pendingUrls: string[] = []
  const track = (url: string | null): string | null => {
    if (url) pendingUrls.push(url)
    return url
  }
  try {
    const ops = buildPipelineOps(params.toggles)
    const inspectFirst = await wasmInspectBytes(params.bytes, params.fileName)
    const target =
      params.targetFormat ??
      (ops.length > 0 ? defaultTargetFormat(inspectFirst.inspection) : inspectFirst.inspection.format)

    let beforeUrl: string | null = null
    if (inspectFirst.previewPng && inspectFirst.previewPng.length > 0) {
      beforeUrl = track(
        URL.createObjectURL(new Blob([blobPart(inspectFirst.previewPng)], { type: "image/png" })),
      )
    } else if (inspectFirst.inspection.format === "svg") {
      beforeUrl = track(
        URL.createObjectURL(new Blob([blobPart(params.bytes)], { type: "image/svg+xml" })),
      )
    }

    const result = await wasmProcessBytes({
      bytes: params.bytes,
      fileName: params.fileName,
      ops,
      targetFormat: ops.length > 0 ? target : null,
      quality: null,
    })

    const afterUrl = track(previewUrlFromBase64(result.previewPngBase64 ?? null))
    let afterFallback: string | null = null
    if (!afterUrl && result.outputBytesRaw.length > 0 && IMAGE_PREVIEW_FORMATS.has(result.outputFormat)) {
      const mime =
        result.outputFormat === "svg"
          ? "image/svg+xml"
          : result.outputFormat === "png"
            ? "image/png"
            : result.outputFormat === "jpeg"
              ? "image/jpeg"
              : result.outputFormat === "webp"
                ? "image/webp"
                : "image/gif"
      afterFallback = track(
        URL.createObjectURL(new Blob([blobPart(result.outputBytesRaw)], { type: mime })),
      )
    }

    let heatmapUrl: string | null = null
    if (ops.length > 0 && result.outputBytesRaw.length > 0) {
      try {
        const diff = await wasmDiffBytes({
          before: params.bytes,
          after: result.outputBytesRaw,
          beforeName: params.fileName,
          afterName: exportFileName(params.fileName, result.outputFormat),
        })
        if (diff.heatmapPng && diff.heatmapPng.length > 0) {
          heatmapUrl = track(
            URL.createObjectURL(new Blob([blobPart(diff.heatmapPng)], { type: "image/png" })),
          )
        }
      } catch {
        // Diff may be unavailable for some format pairs; preview still works.
      }
    }

    return {
      beforeUrl,
      afterUrl: afterUrl ?? afterFallback,
      heatmapUrl,
      result,
    }
  } catch (err) {
    revokePreviewUrls(...pendingUrls)
    throw err
  }
}

export function revokePreviewUrls(...urls: Array<string | null | undefined>) {
  for (const u of urls) {
    if (u) URL.revokeObjectURL(u)
  }
}