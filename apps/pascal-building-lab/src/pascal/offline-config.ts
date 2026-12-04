import { configureViewer } from '@pascal-app/viewer'

/** Unused local paths so the viewer never hits editor CDNs or decoder hosts. */
const UNUSED = '/offline-unused/'

export function configureOfflineViewer() {
  configureViewer({
    assetsBaseUrl: UNUSED,
    storageUrl: UNUSED,
    sfxBaseUrl: UNUSED,
    iconsBaseUrl: UNUSED,
    decoders: {
      dracoPath: `${UNUSED}draco/`,
      basisPath: `${UNUSED}basis/`,
    },
  })
}