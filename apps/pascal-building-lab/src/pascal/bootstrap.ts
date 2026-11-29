import { loadPlugin } from '@pascal-app/core'
import { renderPlugin } from '@pascal-app/nodes/render'

import { configureOfflineViewer } from './offline-config'

export async function bootstrapPascal(): Promise<void> {
  configureOfflineViewer()
  await loadPlugin(renderPlugin)
}