import { ExercisePlayer, type Mistake, type Sex } from '../vendor/player'
import './style.css'

interface Exercise {
  id: string
  name: string
  fps: number
  frames: number
  equipment: string
  muscles: { name: string; share: number }[]
  mistakes: (Mistake & { label: string })[]
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const time = $<HTMLInputElement>('time')
const search = $<HTMLInputElement>('search')
const muscleFilter = $<HTMLSelectElement>('muscle')
const equipmentFilter = $<HTMLSelectElement>('equipment')
const message = $('message')
const queueList = $<HTMLOListElement>('queue-list')
const queueStatus = $('queue-status')
const queueAdd = $<HTMLButtonElement>('queue-add')
const queueClear = $<HTMLButtonElement>('queue-clear')
const queueRun = $<HTMLButtonElement>('queue-run')
const speed = $<HTMLInputElement>('speed')
const speedLabel = $<HTMLOutputElement>('speed-label')

let exercises: Exercise[] = []
let shown: Exercise[] = []
let current: Exercise | undefined
let sex: Sex = 'male'
let muscle = 0
let mistake: Mistake | null = null
let wrong = false

const queue: Exercise[] = []
let queuePlaying = false
let queueIndex = 0
let restUntil = 0
let lastFrame = -1
let queueCountLoops = false
let queueSuppressLoops = false
let queueSession = 0
let restTimer: ReturnType<typeof setTimeout> | null = null
const REST_SECONDS = 20

/** Autoplay loop wrap: large backward frame jump (not a one-frame glitch or manual scrub). */
function frameLooped(prev: number, next: number, frames: number, autoplaying: boolean) {
  if (!autoplaying || frames <= 1 || prev < 0 || next >= prev) return false
  const back = prev - next
  if (back <= 1) return false
  return back > frames / 2 || (prev > frames / 3 && next < frames / 3)
}

function resolvePublic(pathname: string) {
  return new URL(pathname, document.baseURI).href
}

const player = new ExercisePlayer($<HTMLCanvasElement>('stage'), {
  data: resolvePublic('data/'),
  onFrame(frame) {
    time.value = String(frame)
    time.style.setProperty('--at', `${(100 * frame) / Math.max(1, player.frames - 1)}%`)
    $('frame').textContent = `${frame + 1} / ${player.frames}`
    if (queuePlaying && queueCountLoops && !queueSuppressLoops && player.playing) {
      const item = queue[queueIndex]
      if (item && current?.id === item.id && frameLooped(lastFrame, frame, player.frames, player.playing)) {
        onQueueLoopComplete()
      }
    }
    lastFrame = frame
  },
  onMuscle: (hit) => pickMuscle(hit === muscle ? 0 : hit),
})

function say(text: string) {
  message.textContent = text
  message.hidden = !text
}

function chip(text: string, onclick: () => void) {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = text
  button.onclick = onclick
  return button
}

function pickMuscle(index: number) {
  muscle = index
  player.select(index)
  press()
}

function show(next: Mistake | null, bad: boolean) {
  mistake = next
  wrong = Boolean(next) && bad
  player.compare(mistake, wrong)
  press()
}

function press() {
  ;[...$('muscles').children].forEach((b, i) => b.setAttribute('aria-pressed', String(muscle === i + 1)))
  ;[...$('mistakes').children].forEach((b, i) => {
    b.setAttribute('aria-pressed', String(mistake?.id === current!.mistakes[i].id))
    b.classList.toggle('good', !wrong)
  })
  for (const b of document.querySelectorAll<HTMLElement>('[data-form]')) {
    b.setAttribute('aria-pressed', String((b.dataset.form === 'wrong') === wrong))
  }
  for (const b of document.querySelectorAll<HTMLElement>('[data-sex]')) {
    b.setAttribute('aria-pressed', String(b.dataset.sex === sex))
  }
  $('play').textContent = player.playing ? 'Pause' : 'Play'
  speedLabel.textContent = `${speed.value}×`
  updateQueueButtons()
}

function updateQueueButtons() {
  const hasCurrent = Boolean(current)
  queueAdd.disabled = !hasCurrent || queuePlaying
  queueClear.disabled = queue.length === 0 || queuePlaying
  queueRun.disabled = queue.length === 0 || queuePlaying
}

function renderQueue() {
  queueList.replaceChildren(
    ...queue.map((ex, i) => {
      const li = document.createElement('li')
      li.textContent = `${i + 1}. ${ex.name}`
      return li
    }),
  )
  updateQueueButtons()
}

function queueAddCurrent() {
  if (!current || queue.some((e) => e.id === current!.id)) {
    queueStatus.textContent = current ? 'Exercise already in queue.' : 'Pick an exercise first.'
    return
  }
  queue.push(current)
  queueStatus.textContent = `Added ${current.name}.`
  renderQueue()
}

function queueClearAll() {
  queue.length = 0
  stopQueue('Queue cleared.')
  renderQueue()
}

function stopQueue(statusMessage = '') {
  queuePlaying = false
  queueIndex = 0
  restUntil = 0
  queueCountLoops = false
  queueSuppressLoops = false
  queueSession += 1
  if (restTimer !== null) {
    clearTimeout(restTimer)
    restTimer = null
  }
  queueStatus.textContent = statusMessage
}

async function startQueue() {
  if (!queue.length) return
  queuePlaying = true
  queueIndex = 0
  updateQueueButtons()
  await playQueueItem()
}

async function playQueueItem() {
  const session = queueSession
  if (!queuePlaying || queueIndex >= queue.length) {
    stopQueue('Workout complete.')
    renderQueue()
    return
  }
  queueCountLoops = false
  lastFrame = -1
  const item = queue[queueIndex]!
  queueStatus.textContent = `Set ${queueIndex + 1} of ${queue.length}: ${item.name}`
  go(item.id)
  await open()
  if (!queuePlaying || session !== queueSession) return
  lastFrame = player.frame
  queueCountLoops = true
  queueSuppressLoops = false
  player.play()
  press()
}

function resumeQueueLoopCounting() {
  if (!queuePlaying || !queueCountLoops) return
  const item = queue[queueIndex]
  if (!item || current?.id !== item.id) return
  queueSuppressLoops = false
  lastFrame = player.frame
}

function onQueueLoopComplete() {
  if (!queuePlaying || restUntil > 0 || restTimer !== null) return
  const item = queue[queueIndex]
  if (!item || !current || item.id !== current.id) return
  player.pause()
  queueCountLoops = false
  queueIndex += 1
  if (queueIndex >= queue.length) {
    stopQueue('Workout complete.')
    renderQueue()
    return
  }
  const session = queueSession
  restUntil = performance.now() + REST_SECONDS * 1000
  queueStatus.textContent = `Rest ${REST_SECONDS}s — next: ${queue[queueIndex]!.name}`
  restTimer = window.setTimeout(() => {
    restTimer = null
    restUntil = 0
    if (!queuePlaying || session !== queueSession) return
    void playQueueItem()
  }, REST_SECONDS * 1000)
}

async function open() {
  const [id, body] = location.hash.slice(1).split('/')
  const next = exercises.find((e) => e.id === id) ?? exercises[0]
  if (!next) return
  sex = body === 'female' ? 'female' : 'male'
  current = next
  muscle = 0
  mistake = null
  wrong = false
  $('forms').hidden = !next.mistakes.length
  document.title = `${next.name} · Exercises Lab`
  $('name').textContent = next.name
  $('muscles').replaceChildren(
    ...next.muscles.map((m, i) => chip(m.name, () => pickMuscle(muscle === i + 1 ? 0 : i + 1))),
  )
  $('mistakes').replaceChildren(
    ...next.mistakes.map((m) =>
      chip(m.label, () => (mistake?.id === m.id && wrong ? show(null, false) : show(m, true))),
    ),
  )
  time.max = String(next.frames - 1)
  mark()
  press()
  say('')
  try {
    await player.load(
      next.id,
      sex,
      next.muscles.map((m) => m.share),
    )
  } catch (error) {
    if (current !== next || (error instanceof DOMException && error.name === 'AbortError')) return
    console.error(error)
    say('This exercise could not be loaded. Check your connection and try again.')
  }
}

function go(id: string) {
  location.hash = `${id}/${sex}`
}

function mark() {
  $('list').querySelector('[aria-current]')?.removeAttribute('aria-current')
  const link = $('list').querySelector(`[data-id="${current?.id}"]`)
  link?.setAttribute('aria-current', 'true')
  link?.scrollIntoView({ block: 'nearest' })
}

function list() {
  const words = search.value.toLowerCase().split(/\s+/).filter(Boolean)
  shown = exercises.filter((e) => {
    const matchesSearch = words.every((w) => e.name.toLowerCase().includes(w))
    const matchesMuscle =
      !muscleFilter.value || e.muscles.some((m) => m.name === muscleFilter.value)
    const matchesEquipment = !equipmentFilter.value || e.equipment === equipmentFilter.value
    return matchesSearch && matchesMuscle && matchesEquipment
  })
  $('count').textContent = shown.length === 1 ? '1 exercise' : `${shown.length} exercises`
  $('list').replaceChildren(
    ...shown.map((e) => {
      const item = document.createElement('li')
      const link = document.createElement('a')
      link.href = `#${e.id}/${sex}`
      link.dataset.id = e.id
      link.textContent = e.name
      link.onclick = (event) => {
        if (event.metaKey || event.ctrlKey) return
        event.preventDefault()
        if (queuePlaying) stopQueue('Workout stopped.')
        go(e.id)
      }
      item.append(link)
      return item
    }),
  )
  mark()
}

function step(by: number) {
  if (!shown.length) return
  if (queuePlaying) {
    stopQueue('Workout stopped.')
    renderQueue()
  }
  const at = shown.findIndex((e) => e.id === current?.id)
  go(shown[at < 0 ? 0 : (at + by + shown.length) % shown.length].id)
}

function toggle() {
  if (player.playing) player.pause()
  else {
    player.play()
    resumeQueueLoopCounting()
  }
  press()
}

$('previous').onclick = () => step(-1)
$('next').onclick = () => step(1)
$('play').onclick = toggle
time.oninput = () => {
  if (queuePlaying && queueCountLoops) queueSuppressLoops = true
  player.pause()
  player.seek(Number(time.value))
  lastFrame = player.frame
  press()
}
speed.oninput = () => {
  player.speed = Number(speed.value)
  speedLabel.textContent = `${speed.value}×`
}
search.oninput = () => list()
muscleFilter.onchange = () => list()
equipmentFilter.onchange = () => list()
queueAdd.onclick = () => queueAddCurrent()
queueClear.onclick = () => queueClearAll()
queueRun.onclick = () => void startQueue()

for (const b of document.querySelectorAll<HTMLElement>('[data-sex]')) {
  b.onclick = () => {
    location.hash = `${current?.id}/${b.dataset.sex}`
  }
}
for (const b of document.querySelectorAll<HTMLElement>('[data-form]')) {
  b.onclick = () =>
    b.dataset.form === 'wrong' ? show(mistake ?? current!.mistakes[0] ?? null, true) : show(wrong ? mistake : null, false)
}
addEventListener('hashchange', () => void open())
addEventListener('keydown', (e) => {
  if (e.target !== document.body) return
  if (e.key === ' ') {
    e.preventDefault()
    toggle()
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    player.pause()
    player.seek(player.frame + (e.key === 'ArrowLeft' ? -1 : 1))
    press()
  }
})

fetch(resolvePublic('data/catalog.json'))
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
  .then((all: Exercise[]) => {
    exercises = all
    for (const name of [...new Set(all.flatMap((e) => e.muscles.map((m) => m.name)))].sort()) {
      muscleFilter.add(new Option(name, name))
    }
    for (const name of [...new Set(all.map((e) => e.equipment))].sort()) {
      equipmentFilter.add(new Option(name, name))
    }
    list()
    renderQueue()
    return open()
  })
  .catch((error) => {
    console.error(error)
    say('The exercise list could not be loaded.')
  })