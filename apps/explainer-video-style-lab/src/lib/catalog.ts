import raw from './catalog-data.json'

export type AspectRatio = '16:9' | '9:16'

export type ExplainerStyleMeta = {
  id: string
  station: string
  stationTitleEn: string
  order: number
  titleEn: string
  taglineEn: string
  palette: string[]
  duration: number
  supports: AspectRatio[]
  tech: string[]
  benchmarkChannel?: string
  demoTitleEn: string
}

export type StationMeta = { id: string; titleEn: string }

export type ExplainerCatalog = {
  stations: StationMeta[]
  styles: ExplainerStyleMeta[]
}

export const catalog = raw as ExplainerCatalog

const idSet = new Set(catalog.styles.map((s) => s.id))

export function isAllowedStyleId(id: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && idSet.has(id)
}

export function styleById(id: string): ExplainerStyleMeta | undefined {
  if (!isAllowedStyleId(id)) return undefined
  return catalog.styles.find((s) => s.id === id)
}

export function groupStylesByStation(styles: ExplainerStyleMeta[]): Map<string, ExplainerStyleMeta[]> {
  const map = new Map<string, ExplainerStyleMeta[]>()
  for (const st of catalog.stations) map.set(st.id, [])
  for (const s of styles) {
    const bucket = map.get(s.station)
    if (bucket) bucket.push(s)
    else map.set(s.station, [s])
  }
  for (const [, list] of map) list.sort((a, b) => a.order - b.order)
  return map
}

export function filterStyles(
  styles: ExplainerStyleMeta[],
  query: string,
  stationId: string | 'all',
): ExplainerStyleMeta[] {
  const q = query.trim().toLowerCase()
  return styles.filter((s) => {
    if (stationId !== 'all' && s.station !== stationId) return false
    if (!q) return true
    const hay = [
      s.id,
      s.titleEn,
      s.taglineEn,
      s.stationTitleEn,
      s.benchmarkChannel ?? '',
      s.demoTitleEn,
    ]
      .join(' ')
      .toLowerCase()
    return hay.includes(q)
  })
}