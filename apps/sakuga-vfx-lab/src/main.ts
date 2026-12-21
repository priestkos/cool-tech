import './style.css'
import { INTENSITY_NOTE, mountGallery } from './gallery/build-gallery'
import { initPlayground } from './playground'
import { initSourceViewer, mountSourceShortcuts, openSourceViewer } from './source-viewer'
import { mountSpecimenBar } from './specimen'
import { loadSakugaScripts, registryJson, verifyCustomElements } from './sakuga/load-scripts'
import { setCardIntensity, applyIntensityForCard } from './lib/intensity'

const statusEl = document.querySelector<HTMLElement>('#boot-status')

async function boot(): Promise<void> {
  try {
    await loadSakugaScripts()
    const missing = verifyCustomElements()
    const fx = window.SakugaFX
    if (!fx || fx.version !== 2) throw new Error('SakugaFX v2 did not load')
    if (missing.length) throw new Error(`Missing elements: ${missing.join(', ')}`)

    const gridV2 = document.querySelector<HTMLElement>('#grid-v2')
    const gridV1 = document.querySelector<HTMLElement>('#grid-v1')
    const sourcePanel = document.querySelector<HTMLElement>('#source-panel')
    if (!gridV2 || !gridV1 || !sourcePanel) throw new Error('Missing layout roots')

    initSourceViewer(sourcePanel)
    mountGallery(gridV2, gridV1, (path, title) => void openSourceViewer(path, title))

    const specimen = document.querySelector<HTMLElement>('#sfx-grid-wrap')
    if (specimen) mountSpecimenBar(specimen)

    const playground = document.querySelector<HTMLElement>('#playground')
    if (playground) initPlayground(playground)

    mountSourceShortcuts(document.querySelector<HTMLElement>('#source-shortcuts')!)

    const note = document.querySelector<HTMLElement>('#intensity-note')
    if (note) note.textContent = INTENSITY_NOTE

    wireTabs()
    wireGlobalTuning()
    wireGalleryFilters()

    if (statusEl) {
      statusEl.textContent = `Ready — ${registryJson.items.length} controls in registry, ${missing.length === 0 ? '30' : '?'} elements defined.`
      statusEl.hidden = false
    }
    document.body.classList.remove('booting')
  } catch (err) {
    if (statusEl) {
      statusEl.textContent = `Boot failed: ${String(err)}`
      statusEl.hidden = false
    }
    console.error(err)
  }
}

function wireTabs(): void {
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-app-tab]')]
  const panels = [...document.querySelectorAll<HTMLElement>('[data-app-panel]')]
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      const target = tab.dataset.appTab
      tabs.forEach((t) => {
        const on = t === tab
        t.classList.toggle('active', on)
        t.setAttribute('aria-selected', String(on))
      })
      panels.forEach((p) => {
        p.hidden = p.dataset.appPanel !== target
      })
    })
  }
}

function wireGlobalTuning(): void {
  const fx = window.SakugaFX
  if (!fx) return
  setCardIntensity('__global__', 1)

  const globalFx = document.querySelector<HTMLInputElement>('#global-fx')
  const globalOut = document.querySelector<HTMLElement>('#global-fx-out')
  const globalStiff = document.querySelector<HTMLInputElement>('#global-stiff')
  const globalSfx = document.querySelector<HTMLInputElement>('#global-sfx')
  const calmToggle = document.querySelector<HTMLInputElement>('#calm-toggle')
  const calmOs = document.querySelector<HTMLElement>('#calm-os')
  const calmLive = document.querySelector<HTMLElement>('#calm-live')

  const syncOut = () => {
    if (globalOut) globalOut.textContent = fx.tune.fxScale.toFixed(2)
    if (calmLive) calmLive.textContent = String(fx.calm)
  }

  globalFx?.addEventListener('input', () => {
    fx.tune.fxScale = Number(globalFx.value)
    setCardIntensity('__global__', fx.tune.fxScale)
    fx.applyTune()
    syncOut()
  })
  globalStiff?.addEventListener('input', () => {
    fx.tune.stiffness = Number(globalStiff.value)
    fx.applyTune()
  })
  globalSfx?.addEventListener('input', () => {
    fx.tune.sfxSize = Number(globalSfx.value)
    fx.applyTune()
  })

  const osReduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  const refreshOs = () => {
    if (calmOs) calmOs.textContent = osReduce.matches ? 'reduce (OS)' : 'no-preference (OS)'
  }
  osReduce.addEventListener('change', refreshOs)
  refreshOs()

  calmToggle?.addEventListener('change', () => {
    if (calmToggle.checked) fx.setCalm(true)
    else fx.clearCalm()
    syncOut()
  })

  document.querySelector('#lab-shell')?.addEventListener('pointerdown', (e) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>('[data-card-id]')
    if (card?.dataset.cardId) applyIntensityForCard(card.dataset.cardId)
    else applyIntensityForCard('__global__')
  }, true)

  syncOut()
  window.setInterval(syncOut, 500)
}

function wireGalleryFilters(): void {
  const filterBtns = [...document.querySelectorAll<HTMLButtonElement>('[data-filter]')]
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.filter ?? 'all'
      filterBtns.forEach((b) => {
        b.classList.toggle('active', b === btn)
        b.setAttribute('aria-selected', String(b === btn))
      })
      document.querySelectorAll<HTMLElement>('[data-sec]').forEach((s) => {
        s.hidden = mode !== 'all' && s.dataset.sec !== mode
      })
    })
  })
}

void boot()