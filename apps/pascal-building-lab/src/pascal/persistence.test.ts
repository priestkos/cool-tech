import { afterEach, beforeAll, describe, expect, test } from 'bun:test'
import { applySceneSnapshot, clearSceneHistory, getSceneDocument, useScene } from '@pascal-app/core'
import { del, set } from 'idb-keyval'

import { bootstrapPascal } from './bootstrap'
import {
  IDB_DOCUMENT_KEY,
  exportDocumentJson,
  importDocumentJson,
  loadDocumentFromIdb,
} from './persistence'
import { PLUGIN_ID } from './scene-utils'
import { buildSampleHouseDocument } from './sample-house'

beforeAll(async () => {
  await bootstrapPascal()
})

afterEach(() => {
  useScene.getState().clearScene()
  useScene.getState().loadScene()
  clearSceneHistory()
})

describe('loadDocumentFromIdb', () => {
  test('returns false when the saved value is not a document', async () => {
    await del(IDB_DOCUMENT_KEY)
    expect(await loadDocumentFromIdb()).toBe(false)

    await set(IDB_DOCUMENT_KEY, { nodes: {} })
    expect(await loadDocumentFromIdb()).toBe(false)

    await set(IDB_DOCUMENT_KEY, { rootNodeIds: [] })
    expect(await loadDocumentFromIdb()).toBe(false)
  })

  test('defaults an empty plugin list to the core plugin', async () => {
    buildSampleHouseDocument()
    const snapshot = JSON.parse(exportDocumentJson())
    snapshot.installedPlugins = []
    await set(IDB_DOCUMENT_KEY, snapshot)
    useScene.getState().clearScene()
    expect(await loadDocumentFromIdb()).toBe(true)
    expect(getSceneDocument().installedPlugins).toEqual([PLUGIN_ID])
  })

  test('keeps an explicit plugin list', async () => {
    buildSampleHouseDocument()
    const snapshot = JSON.parse(exportDocumentJson())
    snapshot.installedPlugins = ['other']
    await set(IDB_DOCUMENT_KEY, snapshot)
    useScene.getState().clearScene()
    expect(await loadDocumentFromIdb()).toBe(true)
    expect(getSceneDocument().installedPlugins).toEqual(['other'])
  })
})

describe('importDocumentJson', () => {
  test('rejects text that is not JSON', () => {
    expect(() => importDocumentJson('not json')).toThrow(SyntaxError)
  })

  test('rejects a snapshot applySceneSnapshot does not apply', () => {
    useScene.getState().loadScene()
    const snapshot = getSceneDocument()
    expect(applySceneSnapshot(snapshot, { origin: 'load' })).toBe(false)
    expect(() => importDocumentJson(JSON.stringify(snapshot))).toThrow('Invalid scene snapshot')
  })

  test('rejects an empty object with the library error', () => {
    expect(() => importDocumentJson('{}')).toThrow(
      'Object.entries requires that input parameter not be null or undefined',
    )
  })
})
