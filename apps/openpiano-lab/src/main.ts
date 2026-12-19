import '@fontsource-variable/dm-sans'
import '@fontsource-variable/newsreader'
import {
  ChevronsUpDown,
  FileMusic,
  Hand,
  Info,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Search,
  SkipBack,
  SkipForward,
  Upload,
  Video,
  Volume2,
  VolumeX,
  X,
  createIcons,
} from 'lucide'
import { labels } from '@openpiano/motion'
import type { View } from '@openpiano/motion'
import { findPieceFromLocation, firstPiece, piecePath, pieces } from '@openpiano/score'
import type { Piece } from '@openpiano/score'
import { imageUrl } from '@openpiano/stage'
import { PlayerController } from './app/player'
import { createChrome } from './ui/chrome'
import { button, dialog, el, input } from './ui/dom'
import { createLibrary } from './ui/library'
import { bindFileDrop, bindShortcuts } from './ui/shortcuts'
import { bindPopover, createRadioGroup, createTimeline } from './ui/transport'

const playerRoot = el('player')
const canvas = el<HTMLCanvasElement>('scene')
const detailsDialog = dialog('details')

let player: PlayerController
const library = createLibrary(pieces, (piece) => void player.load(piece, true))
const closeSpeeds = bindPopover('speed', 'speeds')
const closeCameras = bindPopover('camera', 'cameras')
const chrome = createChrome(
  () => player?.resize(),
  () => {
    library.close()
    closeSpeeds()
  },
)
const timeline = createTimeline()

const SPEED_PRESETS = {
  '0.5': '0.5×',
  '0.75': '0.75×',
  '1.0': '1×',
  '1.25': '1.25×',
  '1.5': '1.5×',
} as const
const SPEED_KEYS = Object.keys(SPEED_PRESETS) as (keyof typeof SPEED_PRESETS)[]

const setCameraRadio = createRadioGroup<View>(
  'angles',
  labels,
  chrome.motionReduced ? 'treble' : 'auto',
  (view) => player.setView(view),
  (view) => (view === 'auto' ? '' : imageUrl(view)),
)
const setSpeedRadio = createRadioGroup<keyof typeof SPEED_PRESETS>(
  'rates',
  SPEED_PRESETS,
  '1.0',
  (rate) => player.setSpeed(Number(rate)),
)

let historyMode: 'replace' | 'push' = 'replace'

function syncPieceUrl(piece: Piece | undefined, mode: 'replace' | 'push') {
  const next = new URL(location.href)
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/')
  next.searchParams.delete('piece')
  next.searchParams.delete('p')
  next.pathname = piece
    ? new URL(piecePath(piece).replace(/^\//, ''), new URL(base, location.origin)).pathname
    : new URL(base, location.origin).pathname
  const target = next.pathname + next.search + next.hash
  const current = location.pathname + location.search + location.hash
  if (target === current) return
  try {
    if (mode === 'push') history.pushState({ piece: piece?.path ?? null }, '', target)
    else history.replaceState({ piece: piece?.path ?? null }, '', target)
  } catch {
    // Ignore restricted history APIs (e.g. opaque origins).
  }
}

player = new PlayerController({
  canvas,
  pieces,
  chrome,
  timeline,
  onPieceChange: (piece) => {
    library.setCurrent(piece)
    syncPieceUrl(piece, historyMode)
    historyMode = 'push'
  },
  onViewChange: setCameraRadio,
  onSpeedChange: (speed) => {
    setSpeedRadio(SPEED_KEYS.find((k) => Number(k) === speed))
  },
})

window.addEventListener('popstate', () => {
  const target = findPieceFromLocation(pieces, location)
  if (!target || target === player.piece) return
  historyMode = 'replace'
  void player.load(target, player.playing)
})

button('play').onclick = () => void player.toggle()
button('previous').onclick = () => player.step(-1)
button('next').onclick = () => player.step(1)
button('restart').onclick = () => player.restart()
input('seek').oninput = () => player.seek(input('seek').valueAsNumber)
input('volume').oninput = () => player.setVolume(input('volume').valueAsNumber)
button('mute').onclick = () => player.toggleMute()

button('about').onclick = () => {
  if (player.score) player.stop()
  detailsDialog.showModal()
}
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((btn) => {
  const dlg = btn.closest('dialog')
  if (dlg) btn.onclick = () => dlg.close()
})

button('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (chrome.isFullscreen) chrome.setFullscreen(false)
    else if (playerRoot.requestFullscreen) await playerRoot.requestFullscreen()
    else chrome.setFullscreen(true)
  } catch {
    chrome.setFullscreen(!chrome.isFullscreen)
  }
}
document.addEventListener('fullscreenchange', () =>
  chrome.setFullscreen(!!document.fullscreenElement),
)
button('frame').onclick = () => chrome.setCinemaFrame(!chrome.isCinemaFrame)
chrome.setCinemaFrame(false)
button('hands').onclick = () => player.setHandsShown(!player.handsShown)

bindFileDrop({ player, chrome, detailsDialog })
bindShortcuts({
  player,
  chrome,
  library,
  closePopovers: () => {
    library.close()
    closeSpeeds()
    closeCameras()
  },
})

createIcons({
  icons: {
    Upload,
    SkipBack,
    SkipForward,
    Play,
    Pause,
    RotateCcw,
    Volume2,
    VolumeX,
    Maximize,
    Minimize,
    ChevronsUpDown,
    FileMusic,
    Info,
    Search,
    X,
    Video,
    Hand,
  },
})

const first = findPieceFromLocation(pieces, location) ?? firstPiece()
chrome.showPieceName(first.title, first.composer)
void Promise.race([
  Promise.allSettled(
    ['"DM Sans"', 'Newsreader'].map((family) => document.fonts.load('1em ' + family)),
  ),
  new Promise((done) => setTimeout(done, 3000)),
]).then(() => chrome.setBooted())
void player.load(first)