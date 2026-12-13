/** Listbox row for tui `Listbox` items. */
export interface PickerItem {
  value: string
  label: string
}

/** Filters catalog labels by a case-insensitive substring query. */
export function filterPickerItems(
  catalog: readonly string[],
  query: string,
): PickerItem[] {
  const needle = query.trim().toLowerCase()
  return catalog
    .filter((label) => (needle ? label.toLowerCase().includes(needle) : true))
    .map((label) => ({ value: label, label }))
}

/** Default demo catalog (fruits), shared by app and tests. */
export const PICKER_CATALOG = [
  "Apple",
  "Apricot",
  "Banana",
  "Blueberry",
  "Cherry",
  "Fig",
  "Grape",
  "Kiwi",
  "Lemon",
  "Mango",
  "Melon",
  "Orange",
  "Peach",
  "Plum",
] as const