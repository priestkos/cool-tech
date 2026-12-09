import ImageTracer from "imagetracerjs"
import { analyzeSvg } from "@/lib/svg-stats"

export type BaselineResult = {
  engine: "vtracer" | "imagetracerjs"
  svg: string
  pathCount: number
  pointCount: number
  byteSize: number
}

/** Stored Vision Cortex baseline (generated via `node scripts/write-baselines.mjs`). */
export async function loadStoredVTracerBaseline(): Promise<BaselineResult> {
  const response = await fetch(`${import.meta.env.BASE_URL}baselines/vtracer-browser-session-logo.svg`)
  const svg = await response.text()
  const stats = analyzeSvg(svg)
  return {
    engine: "vtracer",
    svg,
    pathCount: stats.pathCount,
    pointCount: stats.pointCount,
    byteSize: new TextEncoder().encode(svg).length,
  }
}

/** ImageTracerJS — baseline only, not OpenVector. */
export async function traceWithImageTracer(imageUrl: string): Promise<BaselineResult> {
  const response = await fetch(imageUrl)
  const blob = await response.blob()
  const bitmap = await createImageBitmap(blob)
  const canvas = document.createElement("canvas")
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("2D context unavailable")
  ctx.drawImage(bitmap, 0, 0)
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const svg = ImageTracer.imagedataToSVG(imageData, { scale: 1 })
  const stats = analyzeSvg(svg)
  return {
    engine: "imagetracerjs",
    svg,
    pathCount: stats.pathCount,
    pointCount: stats.pointCount,
    byteSize: new TextEncoder().encode(svg).length,
  }
}