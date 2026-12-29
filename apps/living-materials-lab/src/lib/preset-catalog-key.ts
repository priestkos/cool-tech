export type PresetCatalogRow = { key: string; type: string; preset: string }

/** Map UI/state preset id to the catalog `key` used by `<select>` options. */
export function presetNameToCatalogKey(
  rows: PresetCatalogRow[],
  materialType: string,
  presetOrKey: string,
): string {
  if (rows.length === 0) return presetOrKey

  const owned = rows.find((r) => r.type === materialType && r.key === presetOrKey)
  if (owned) return owned.key

  const slug = presetOrKey.includes("/") ? presetOrKey.split("/").pop()! : presetOrKey
  const qualifiedKey = `${materialType}/${slug}`
  const byQualified = rows.find((r) => r.type === materialType && r.key === qualifiedKey)
  if (byQualified) return byQualified.key

  const byPreset = rows.find((r) => r.type === materialType && r.preset === slug)
  if (byPreset) return byPreset.key

  return presetOrKey
}