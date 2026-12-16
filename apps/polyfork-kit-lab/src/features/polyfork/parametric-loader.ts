import * as THREE from "three"
import type { CatalogAsset, KnobValues, LoadTiming } from "./types"
import { fetchJson } from "./fetch-json"
import { guardedFetch } from "./network"
import { publicUrl } from "./public-url"

export type CreateAssetFn = (options?: KnobValues) => THREE.Object3D

/** Ensures dynamic CDN modules can resolve the `three` specifier to our pinned build. */
export function ensureThreeImportMap(): void {
  const id = "polyfork-three-importmap"
  if (document.getElementById(id)) return
  const threeUrl = `${import.meta.env.BASE_URL ?? "/"}three-import.js`
  const script = document.createElement("script")
  script.id = id
  script.type = "importmap"
  script.textContent = JSON.stringify({
    imports: { three: threeUrl },
  })
  document.head.prepend(script)
}

export async function loadParamsSchema(
  networkMode: "offline" | "live",
  assetId: string
): Promise<unknown> {
  const url =
    networkMode === "live"
      ? `https://polyfork.dev/cdn/${assetId}-params.json`
      : publicUrl(`data/${assetId}-params.json`)
  if (networkMode === "live") {
    const res = await guardedFetch(networkMode, url)
    if (!res.ok) throw new Error(`Params ${res.status}`)
    const contentType = res.headers.get("content-type") ?? ""
    if (!contentType.toLowerCase().includes("json")) {
      throw new Error(
        `Could not load ${url}: expected JSON, got ${contentType || "text/html"} (status ${res.status})`,
      )
    }
    return res.json()
  }
  return fetchJson<unknown>(url)
}

export async function loadParametricModule(
  networkMode: "offline" | "live",
  asset: CatalogAsset
): Promise<{ createAsset: CreateAssetFn; timing: LoadTiming }> {
  const startedAt = performance.now()
  if (networkMode === "offline") {
    throw new Error("Parametric CDN modules require Live Polyfork CDN mode")
  }
  ensureThreeImportMap()
  assertLiveFetchAllowedUrl(asset.module)
  const mod = (await import(/* @vite-ignore */ asset.module)) as {
    createAsset: CreateAssetFn
  }
  const finishedAt = performance.now()
  return {
    createAsset: mod.createAsset,
    timing: {
      startedAt,
      finishedAt,
      ms: Math.round(finishedAt - startedAt),
      label: "parametric-module",
    },
  }
}

function assertLiveFetchAllowedUrl(url: string): void {
  const host = new URL(url).hostname
  if (!host.endsWith("polyfork.dev")) {
    throw new Error(`Blocked non-polyfork module: ${url}`)
  }
}