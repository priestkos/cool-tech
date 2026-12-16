import { useCallback, useEffect, useMemo, useState } from "react"
import {
  type BrandTokens,
  DEFAULT_DARK_TOKENS,
  DEFAULT_LIGHT_TOKENS,
  patchDiagramHtml,
} from "@/lib/brand-tokens"
import type { DiagramType } from "@/lib/diagram-types"
import { fetchJson } from "@/lib/fetch-json"
import { filterGalleryEntries, type GalleryEntry } from "@/lib/gallery-filter"
import { matchMockDescribe } from "@/lib/mock-describe"
import { publicUrl } from "@/lib/public-url"

export type Manifest = {
  galleryPrimary: GalleryEntry[]
  entries: GalleryEntry[]
}

type VerifyCache = {
  note: string
  results: Record<string, { ok: boolean; exitCode: number; stdout: string }>
}

export function useDiagramLab() {
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [verifyCache, setVerifyCache] = useState<VerifyCache | null>(null)
  const [typeFilter, setTypeFilter] = useState<DiagramType | "all">("all")
  const [search, setSearch] = useState("")
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [skin, setSkin] = useState<"light" | "dark">("light")
  const [tokens, setTokens] = useState<BrandTokens>(DEFAULT_LIGHT_TOKENS)
  const [rawHtml, setRawHtml] = useState("")
  const [mockInput, setMockInput] = useState("architecture: frontend, API, DB, Redis")
  const [mockNote, setMockNote] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      const manifestUrl = publicUrl("diagram-design/manifest.json")
      const verifyUrl = publicUrl("diagram-design/verify-cache.json")
      const m = await fetchJson<Manifest>(manifestUrl)
      const withBase = (entry: GalleryEntry): GalleryEntry => ({
        ...entry,
        url: publicUrl(entry.url),
      })
      const resolved: Manifest = {
        ...m,
        galleryPrimary: m.galleryPrimary.map(withBase),
        entries: m.entries.map(withBase),
      }
      setManifest(resolved)
      try {
        setVerifyCache(await fetchJson<VerifyCache>(verifyUrl))
      } catch {
        setVerifyCache(null)
      }
      const first = resolved.galleryPrimary[0]
      if (first) {
        setSelectedUrl(first.url)
        setSelectedFile(first.file)
      }
    })().catch((err: unknown) => setLoadError(String(err)))
  }, [])

  const filtered = useMemo(() => {
    if (!manifest) return []
    return filterGalleryEntries(manifest.entries, typeFilter, search)
  }, [manifest, typeFilter, search])

  const loadDiagram = useCallback(async (url: string, file: string) => {
    setSelectedUrl(url)
    setSelectedFile(file)
    setLoadError(null)
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Failed to load ${url}`)
    setRawHtml(await res.text())
  }, [])

  useEffect(() => {
    if (!selectedUrl || !selectedFile) return
    void loadDiagram(selectedUrl, selectedFile).catch((err: unknown) => setLoadError(String(err)))
  }, [selectedUrl, selectedFile, loadDiagram])

  const patchedHtml = useMemo(() => {
    if (!rawHtml) return ""
    return patchDiagramHtml(rawHtml, tokens)
  }, [rawHtml, tokens])

  const verifyStatus = selectedFile && verifyCache?.results[selectedFile]

  const applySkin = useCallback((next: "light" | "dark") => {
    setSkin(next)
    setTokens(next === "dark" ? { ...DEFAULT_DARK_TOKENS } : { ...DEFAULT_LIGHT_TOKENS })
  }, [])

  const runMockDescribe = useCallback(() => {
    const match = matchMockDescribe(mockInput)
    if (!match) {
      setMockNote("No keyword match — try architecture, sequence, sankey, gantt, or a type slug.")
      return
    }
    setMockNote(`Mock mode: ${match.reason}`)
    setTypeFilter(match.type)
    const url = publicUrl(`diagram-design/assets/${match.fixtureFile}`)
    setSelectedUrl(url)
    setSelectedFile(match.fixtureFile)
  }, [mockInput])

  return {
    manifest,
    verifyCache,
    typeFilter,
    setTypeFilter,
    search,
    setSearch,
    filtered,
    selectedUrl,
    selectedFile,
    selectEntry: (entry: GalleryEntry) => {
      setSelectedUrl(entry.url)
      setSelectedFile(entry.file)
    },
    skin,
    applySkin,
    tokens,
    setTokens,
    patchedHtml,
    mockInput,
    setMockInput,
    mockNote,
    runMockDescribe,
    verifyStatus,
    loadError,
  }
}

export type DiagramLabApi = ReturnType<typeof useDiagramLab>