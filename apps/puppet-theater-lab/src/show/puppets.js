// Puppet specs adapted from nqkane/puppet-theater examples (MIT) at pin 40c7488.

const SKIN = '#d6a676'
const INK = '#150f12'
const CREAM = '#ecdcb6'
const OCHRE = '#cfa244'
const RUST = '#a8442f'
const TEAL = '#2c6b68'
const MUSTARD = '#e8c04a'
const RED = '#c43a3a'
const PLUM = '#4a3048'

export function wanderer(K) {
  const { S, Col } = K
  return K.humanoid({
    name: 'wanderer',
    h: 6,
    colors: { skin: SKIN, top: RUST, bottom: TEAL, shoe: INK },
    parts: {
      head: {
        expressions: ['neutral', 'happy', 'surprised', 'sad'],
        shape: S.sym([[0, -0.04], [0.22, 0], [0.46, 0.34], [0.5, 0.8], [0.3, 1.16], [0, 1.22]]),
        paint: (p, mood) => {
          p.fill(SKIN).facets({ strength: 0.42, chips: 3 })
          p.face(mood, { y: 0.72, gap: 0.22, r: 0.12, mouthY: 0.3, ink: INK })
          p.poly([[0, 0.7], [0.1, 0.5], [0, 0.44], [-0.08, 0.5]], Col.dark(SKIN, 0.25))
        },
      },
      body: {
        paint: (p) =>
          p.fill(RUST).facets().stripes({ w: 0.1, gap: 0.16, c: CREAM, a: 0.85 }).band(-0.14, 0, INK),
      },
    },
    extras: [
      {
        name: 'hat',
        parent: 'head',
        at: [0, 1.12],
        z: 2.5,
        stiff: 3,
        lag: 0.35,
        shape: [[-0.7, 0], [0.7, 0], [0.3, 0.16], [0.12, 0.8], [-0.2, 0.72], [-0.34, 0.16]],
        paint: (p) => p.fill(TEAL).facets({ strength: 0.5 }).band(0.14, 0.26, OCHRE),
      },
    ],
  })
}

export function usher(K) {
  const { S, Col, pal } = K
  return K.humanoid({
    name: 'usher',
    h: 6.2,
    colors: { skin: pal.cream, top: pal.lead, bottom: pal.counter, shoe: pal.ink },
    parts: {
      head: {
        expressions: ['happy', 'wink', 'surprised'],
        shape: S.sym([[0, -0.04], [0.24, 0], [0.5, 0.36], [0.48, 0.86], [0.26, 1.16], [0, 1.2]]),
        paint: (p, mood) => {
          p.fill(Col.mix(pal.cream, pal.lead, 0.18)).facets({ strength: 0.4, chips: 3 })
          p.cheek(-0.3, 0.42, 0.12, pal.lead, 0.6).cheek(0.3, 0.42, 0.12, pal.lead, 0.6)
          p.face(mood, { y: 0.72, gap: 0.22, r: 0.125, mouthY: 0.28, ink: pal.ink, blush: false })
          p.poly([[0, 0.72], [0.1, 0.5], [0, 0.44], [-0.09, 0.5]], pal.counter)
        },
      },
      body: {
        paint: (p) => {
          p.fill(pal.lead).facets({ strength: 0.4 })
          p.poly([[-0.14, 1.4], [0, 0.5], [0.14, 1.4]], pal.cream)
          for (const y of [1.0, 0.72, 0.44, 0.16]) p.circle(-0.3, y, 0.06, pal.trim).circle(0.3, y, 0.06, pal.trim)
          p.band(-0.14, 0, pal.trim)
        },
      },
      armL: { paint: (p) => p.fill(pal.lead).facets().band(-0.78, -0.62, pal.trim) },
      armR: { paint: (p) => p.fill(pal.lead).facets().band(-0.78, -0.62, pal.trim) },
      legL: { paint: (p) => p.fill(pal.counter).facets().vband(-0.03, 0.03, pal.trim) },
      legR: { paint: (p) => p.fill(pal.counter).facets().vband(-0.03, 0.03, pal.trim) },
    },
    extras: [
      {
        name: 'cap',
        parent: 'head',
        at: [0, 1.1],
        z: 2.5,
        brad: false,
        stiff: 3.2,
        lag: 0.3,
        shape: [[-0.5, 0], [0.62, 0], [0.86, -0.06], [0.6, 0.1], [0.5, 0.5], [-0.5, 0.5]],
        paint: (p) => p.fill(pal.counter).facets({ strength: 0.5 }).band(0.06, 0.2, pal.trim),
      },
    ],
  })
}

export function rook(K) {
  const { S, Col } = K
  const F = '#34304a'
  const F2 = '#514a6e'
  const feather = (p) => p.fill(F).facets({ strength: 0.4 }).scales({ r: 0.2, c: F2, a: 0.8, w: 0.035 })
  const wing = [
    [0, 0.16],
    [0.3, 0.02],
    [0.42, -0.6],
    [0.3, -1.25],
    [0.1, -1.0],
    [-0.02, -1.4],
    [-0.2, -1.05],
    [-0.32, -1.3],
    [-0.4, -0.6],
    [-0.26, 0],
  ]
  const wingPaint = (p) =>
    p.fill(Col.dark(F, 0.2)).facets({ strength: 0.45 }).scales({ r: 0.17, c: F2, a: 0.9, w: 0.035 }).band(-0.02, 0.2, RED)
  const leg = (p) => p.fill(MUSTARD).facets().stripes({ w: 0.03, gap: 0.09, c: Col.dark(MUSTARD, 0.5), a: 0.7 })
  const foot = [
    [-0.08, 0.06],
    [0.08, 0.06],
    [0.42, -0.14],
    [0.12, -0.08],
    [0.3, -0.2],
    [0, -0.1],
    [-0.2, -0.2],
    [-0.1, -0.06],
  ]
  return {
    name: 'rook',
    scale: 1.25,
    faces: 'right',
    walk: 'hop',
    speed: 2.2,
    parts: [
      {
        name: 'body',
        shape: S.sym([
          [0, -0.1],
          [0.4, -0.02],
          [0.7, 0.4],
          [0.74, 0.95],
          [0.5, 1.5],
          [0.2, 1.72],
          [0, 1.74],
        ]),
        z: 0,
        brad: false,
        paint: (p) => {
          feather(p)
          p.poly(
            S.sym([
              [0, 0.05],
              [0.3, 0.15],
              [0.44, 0.7],
              [0.3, 1.25],
              [0, 1.4],
            ]),
            CREAM,
            0.92,
          )
        },
      },
      {
        name: 'head',
        parent: 'body',
        at: [0.12, 1.66],
        z: 2,
        stiff: 2.8,
        lag: 0.25,
        brad: false,
        string: [0, 1.02],
        shape: [
          [-0.3, -0.08],
          [0.3, -0.08],
          [0.56, 0.2],
          [0.6, 0.62],
          [0.36, 0.94],
          [-0.1, 1.0],
          [-0.5, 0.74],
          [-0.56, 0.3],
        ],
        paint: (p) => {
          p.fill(F).facets({ strength: 0.45 })
          p.eye(0.2, 0.56, 0.15, { shape: 'round', white: MUSTARD, iris: INK, ring: Col.dark(F, 0.5), look: [0.4, -0.1] })
          p.line(
            [
              [0, 0.84],
              [0.42, 0.74],
            ],
            0.06,
            INK,
          )
        },
      },
      {
        name: 'wingR',
        parent: 'body',
        at: [0.3, 1.3],
        z: 3,
        side: 1,
        string: [0, -0.9],
        shape: wing,
        paint: wingPaint,
      },
    ],
  }
}

export function pim(K) {
  const { S, Col } = K
  const stripedSleeve = (p) => p.fill(CREAM).stripes({ w: 0.09, gap: 0.11, c: RED, a: 0.9 }).facets({ strength: 0.38 })
  const trouser = (p) =>
    p.fill(MUSTARD)
      .stripes({ angle: 90, w: 0.05, gap: 0.12, c: Col.dark(MUSTARD, 0.4), a: 0.6 })
      .facets({ strength: 0.45 })
  const glove = (p) => p.fill(CREAM).facets().line([[-0.2, 0.0], [0.2, 0.0]], 0.05, RED)
  return K.humanoid({
    name: 'pim',
    h: 6.2,
    build: { shoulder: 1.2, hip: 0.6, arm: 0.3, leg: 0.42, upper: 0.86, fore: 0.8, thigh: 0.8, shin: 0.92 },
    parts: {
      body: {
        shape: [
          [-0.42, -0.2],
          [0.42, -0.2],
          [0.52, 0.3],
          [0.66, 0.9],
          [0.6, 1.26],
          [0.3, 1.38],
          [-0.3, 1.38],
          [-0.6, 1.26],
          [-0.66, 0.9],
          [-0.52, 0.3],
        ],
        paint: (p) => {
          p.fill(TEAL).facets({ strength: 0.4 }).band(-0.2, -0.08, RED)
          p.poly([[-0.2, 1.4], [0, 0.72], [0.2, 1.4]], CREAM)
        },
      },
      head: {
        at: [0, 1.36],
        expressions: ['happy', 'joy', 'surprised', 'scared', 'sad', 'worried', 'smug', 'wink'],
        shape: S.sym([[0, -0.04], [0.2, 0], [0.42, 0.3], [0.52, 0.74], [0.46, 1.04], [0.24, 1.2], [0, 1.24]]),
        paint: (p, mood) => {
          p.fill(SKIN).facets({ strength: 0.42, chips: 3 })
          p.face(mood, { y: 0.74, gap: 0.23, r: 0.125, mouthY: 0.27, mouthW: 0.2, ink: INK, brow: PLUM, blush: false })
          p.poly([[0, 0.74], [0.12, 0.5], [0, 0.42], [-0.1, 0.5]], Col.dark(SKIN, 0.22))
        },
      },
      armL: { paint: stripedSleeve },
      foreL: { paint: stripedSleeve },
      armR: { paint: stripedSleeve },
      foreR: { paint: stripedSleeve },
      handL: { paint: glove },
      handR: { paint: glove },
      legL: { shape: S.limb(0.8, 0.52, 0.44), paint: trouser },
      legR: { shape: S.limb(0.8, 0.52, 0.44), paint: trouser },
    },
    extras: [
      {
        name: 'hat',
        parent: 'head',
        at: [0, 1.1],
        z: 2.4,
        stiff: 3,
        damp: 0.4,
        lag: 0.35,
        shape: [
          [-0.5, -0.1],
          [0.5, -0.1],
          [0.92, -0.06],
          [0.96, 0.06],
          [0.52, 0.12],
          [0.46, 0.36],
          [0.1, 0.5],
          [-0.34, 0.42],
          [-0.56, 0.16],
        ],
        paint: (p) => p.fill(TEAL).facets({ strength: 0.5 }).band(-0.1, 0.02, Col.dark(TEAL, 0.4)),
      },
    ],
  })
}

const builders = { wanderer, usher, rook, pim }

export function buildPuppetSpec(id, K) {
  const fn = builders[id]
  if (!fn) throw new Error(`unknown puppet ${id}`)
  return fn(K)
}