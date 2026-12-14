// Original short scene for Puppet Theatre Lab — uses the real show runner API.

import { buildPuppetSpec } from './puppets.js'

let sceneTheme = 'carnival'

export function setSceneTheme(name) {
  sceneTheme = name
}

export default {
  title: 'Lab Curtain Raiser',
  kicker: 'Puppet Theatre Lab',
  byline: 'A quick backstage rehearsal',
  get theme() {
    return sceneTheme
  },
  credit: false,
  stage: { w: 'auto', h: 13, frame: 'open' },
  cast: (K) => ({ hero: K.puppet(buildPuppetSpec('wanderer', K)) }),
  acts: [
    {
      name: 'Rehearsal',
      mood: 'dusk',
      set: (K) => {
        K.place('meadow')
        const { flat, S } = K
        flat({
          z: -5,
          shape: S.hill(K.W + 8, 2.2, 3, 6),
          paint: (p) => p.fill(K.pal.counter).facets({ axis: 'h', strength: 0.3 }),
        })
        return {}
      },
      beats: [
        {
          text: 'The stage manager raised the curtain on an empty meadow.',
          do: ({ stage }) => stage.curtain(true),
        },
        {
          text: 'A wanderer stepped in from the wings, strings taut above the boards.',
          do: ({ hero, sound }) => {
            sound.whoosh(1.2)
            hero.enter('left', -0.6)
          },
        },
        {
          text: '“Good evening,” they said — and meant it.',
          who: 'Wanderer',
          do: ({ hero, at }) => {
            hero.express('happy')
            hero.act('bow')
            at(1.4, () => hero.act('wave', { side: 'R' }))
          },
        },
        {
          text: 'When the night wind picked up, they danced once for the empty seats.',
          do: ({ hero, stage, at }) => {
            stage.mood('night', 1.8)
            hero.loop('dance')
            at(3.2, () => hero.loop(null))
          },
        },
      ],
    },
  ],
}