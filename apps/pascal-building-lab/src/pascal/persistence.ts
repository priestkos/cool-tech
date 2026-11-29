import { applySceneSnapshot, clearSceneHistory, getSceneDocument, type SceneSnapshot } from '@pascal-app/core'
import { get, set } from 'idb-keyval'

import { PLUGIN_ID } from './scene-utils'

export const IDB_DOCUMENT_KEY = 'pascal-building-lab:scene'

export async function saveDocumentToIdb(): Promise<void> {
  const doc = getSceneDocument()
  await set(IDB_DOCUMENT_KEY, doc)
}

export async function loadDocumentFromIdb(): Promise<boolean> {
  const snapshot = await get<SceneSnapshot | undefined>(IDB_DOCUMENT_KEY)
  if (!snapshot?.nodes || !snapshot.rootNodeIds) {
    return false
  }
  applySceneSnapshot(
    {
      ...snapshot,
      installedPlugins: snapshot.installedPlugins?.length
        ? snapshot.installedPlugins
        : [PLUGIN_ID],
    },
    { origin: 'load' },
  )
  clearSceneHistory()
  return true
}

export function exportDocumentJson(): string {
  return JSON.stringify(getSceneDocument(), null, 2)
}

export function importDocumentJson(raw: string): void {
  const parsed = JSON.parse(raw) as SceneSnapshot
  const ok = applySceneSnapshot(parsed, { origin: 'load' })
  if (!ok) {
    throw new Error('Invalid scene snapshot')
  }
  clearSceneHistory()
}