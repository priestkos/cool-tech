export type LabFormat = "word" | "excel" | "powerpoint"

export type ParseMetrics = {
  fileName: string
  fileBytes: number
  wasmInitMs: number | null
  parseMs: number | null
  bundleParseMs: number | null
  blockCount: number | null
  slideCount: number | null
  docxTimings: {
    fileReadMs: number
    parseMs: number
    modelConstructionMs: number
    fontLoadingMs: number
    totalMs: number
  } | null
  detail: string
}

export function emptyMetrics(fileName = "", fileBytes = 0): ParseMetrics {
  return {
    fileName,
    fileBytes,
    wasmInitMs: null,
    parseMs: null,
    bundleParseMs: null,
    blockCount: null,
    slideCount: null,
    docxTimings: null,
    detail: "",
  }
}