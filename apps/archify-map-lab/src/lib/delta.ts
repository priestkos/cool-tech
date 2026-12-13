export type DeltaRow = {
  kind: string
  kindKey: string
  status: string
  id: string
  key?: string
  classifications?: string[]
}

export function summarizeDeltaRows(rows: DeltaRow[]) {
  const added = rows.filter((r) => r.status === 'added').length
  const removed = rows.filter((r) => r.status === 'removed').length
  const changed = rows.filter((r) => r.status === 'changed' || r.status === 'geometry-changed').length
  return { added, removed, changed, total: rows.length }
}