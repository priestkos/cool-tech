export const THEATRES = [
  'carnival',
  'woodland',
  'abyss',
  'midnight',
  'clockwork',
  'frost',
] as const

export type TheatreId = (typeof THEATRES)[number]

export const PLACES = [
  'meadow',
  'forest',
  'sea',
  'underwater',
  'room',
  'cave',
  'snow',
  'town',
  'sky',
] as const

export type PlaceId = (typeof PLACES)[number]

export const PUPPETS = ['wanderer', 'usher', 'rook', 'pim'] as const

export type PuppetId = (typeof PUPPETS)[number]

/** All built-in expression plates from upstream `EXPRESSIONS`. */
export const EXPRESSIONS = [
  'neutral',
  'happy',
  'joy',
  'sad',
  'surprised',
  'scared',
  'angry',
  'worried',
  'sleepy',
  'asleep',
  'smug',
  'wink',
] as const

export type ExpressionId = (typeof EXPRESSIONS)[number]

export const GESTURES = [
  'wave',
  'cheer',
  'bow',
  'shrug',
  'point',
  'reach',
  'think',
  'hips',
  'droop',
  'startle',
  'nod',
  'shake',
  'clap',
  'present',
  'hop',
  'spin',
  'shiver',
] as const

export type GestureId = (typeof GESTURES)[number]

export const LOOPS = ['dance', 'sway', 'sleep', 'tremble', 'float', 'sit', 'juggle', 'row'] as const

export type LoopId = (typeof LOOPS)[number]

export type LabMode = 'explore' | 'scene'

export const PUPPET_LABELS: Record<PuppetId, string> = {
  wanderer: 'Wanderer (template)',
  usher: 'Usher',
  rook: 'Rook (crow)',
  pim: 'Pim (juggler)',
}

export const THEATRE_BLURBS: Record<TheatreId, string> = {
  carnival: 'Fairs and tall tales',
  woodland: 'Folk tales and beasts',
  abyss: 'Voyages and weather',
  midnight: 'Ghosts and old houses',
  clockwork: 'Automata and cities',
  frost: 'Winter quiet',
}