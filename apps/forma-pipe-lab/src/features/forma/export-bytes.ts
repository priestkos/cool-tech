import type { ScultaSession } from "sculta-3d"
import { bytesToArrayBuffer } from "../../lib/bytes"

export type MeshExportFormat = "glb" | "stl" | "3mf" | "step"

export const EXPORT_FORMATS: {
  format: MeshExportFormat
  label: string
  extension: string
  mime: string
}[] = [
  { format: "glb", label: "GLB", extension: "glb", mime: "model/gltf-binary" },
  { format: "stl", label: "STL", extension: "stl", mime: "model/stl" },
  { format: "3mf", label: "3MF", extension: "3mf", mime: "application/vnd.ms-package.3dmanufacturing-3dmodel+xml" },
  { format: "step", label: "STEP", extension: "step", mime: "application/step" },
]

export function exportFromSession(
  session: ScultaSession,
  format: MeshExportFormat
): Uint8Array {
  if (format === "step") {
    return session.exportBytes("step")
  }
  return session.exportBytes(format)
}

export function downloadBytes(
  bytes: Uint8Array,
  filename: string,
  mime: string
): void {
  const blob = new Blob([bytesToArrayBuffer(bytes)], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}