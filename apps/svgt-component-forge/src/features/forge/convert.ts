import { transform, type ExpandProps, type ExportType } from "@svgt/core"
import { FRAMEWORKS, FRAMEWORK_IDS, fileName, type Framework } from "@svgt/core/frameworks"

export { FRAMEWORKS, FRAMEWORK_IDS, fileName }
export type { Framework }

export interface ForgeSettings {
  componentName: string
  typescript: boolean
  exportType: ExportType
  keepDimensions: boolean
  expandProps: ExpandProps
  trimWhitespace: boolean
  svgPropsJson: string
}

export interface ConvertSuccess {
  ok: true
  code: string
  suggestedFile: string
  inputBytes: number
  outputBytes: number
}

export interface ConvertFailure {
  ok: false
  message: string
}

export type ConvertResult = ConvertSuccess | ConvertFailure

function byteLength(text: string) {
  return new TextEncoder().encode(text).byteLength
}

export function parseSvgProps(json: string): Record<string, string | null> | null {
  const trimmed = json.trim()
  if (!trimmed) return null
  const parsed: unknown = JSON.parse(trimmed)
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("svgProps must be a JSON object")
  }
  const out: Record<string, string | null> = {}
  for (const [key, value] of Object.entries(parsed)) {
    if (value !== null && typeof value !== "string") {
      throw new Error(`svgProps.${key} must be a string or null`)
    }
    out[key] = value as string | null
  }
  return out
}

export function convertSvg(svg: string, framework: Framework, settings: ForgeSettings): ConvertResult {
  const inputBytes = byteLength(svg)

  try {
    const svgProps = settings.svgPropsJson.trim() ? parseSvgProps(settings.svgPropsJson) : undefined

    const output: {
      name?: string
      exportType?: ExportType
      dimensions?: boolean
      expandProps?: ExpandProps
      svgProps?: Record<string, string | null>
    } = {
      name: settings.componentName || undefined,
      exportType: settings.exportType,
    }

    if (!settings.keepDimensions) {
      output.dimensions = false
    }
    if (settings.expandProps !== "end") {
      output.expandProps = settings.expandProps
    }
    if (svgProps) {
      output.svgProps = svgProps
    }

    const baseOptions = {
      output,
      ...(settings.trimWhitespace
        ? {
            preTransform: (raw: string) => raw.trim(),
          }
        : {}),
    }

    const typescriptOption = FRAMEWORKS[framework].typescriptOption
      ? { typescript: settings.typescript }
      : {}

    const code = transform(svg, framework, { ...baseOptions, ...typescriptOption })

    const suggestedFile = fileName(
      framework,
      settings.componentName || "SvgIcon",
      FRAMEWORKS[framework].typescriptOption ? settings.typescript : true,
    )

    return {
      ok: true,
      code,
      suggestedFile,
      inputBytes,
      outputBytes: byteLength(code),
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { ok: false, message }
  }
}

export const DEFAULT_SETTINGS: ForgeSettings = {
  componentName: "ForgeIcon",
  typescript: true,
  exportType: "default",
  keepDimensions: true,
  expandProps: "end",
  trimWhitespace: false,
  svgPropsJson: "",
}