// show.js — the starter show. Replace everything here with your own story; keep the shape.
//
// PUPPET SPEC (fill this in before you draw anything: SKILL.md section 3)
//   STORY     one line: who wants what, what stands in the way, how it turns
//   THEATRE   theme (or your own palette), opening w x h, arch
//   CAST      each puppet: silhouette idea, 3 colours, the one feature you would know it by, height, expressions
//   SETS      per act: backcloth, far / mid / near flats, what hangs, what moves
//   MECHANISMS  what flies, slides, rises, rocks, spins; any ticker of your own
//   LIGHT     mood per act and the changes inside beats

const OCHRE = '#cfa244', RUST = '#a8442f', TEAL = '#2c6b68', CREAM = '#ecdcb6', INK = '#150f12', SKIN = '#d6a676';

// One puppet: the standard skeleton, with its own head, body and one extra part.
function wanderer(K) {
  const { S, Col } = K;
  return K.humanoid({
    name: 'wanderer', h: 6,
    colors: { skin: SKIN, top: RUST, bottom: TEAL, shoe: INK },
    parts: {
      head: {
        expressions: ['neutral', 'happy', 'surprised', 'sad'],
        shape: S.sym([[0, -0.04], [0.22, 0], [0.46, 0.34], [0.5, 0.8], [0.3, 1.16], [0, 1.22]]),
        paint: (p, mood) => {
          p.fill(SKIN).facets({ strength: 0.42, chips: 3 });
          p.face(mood, { y: 0.72, gap: 0.22, r: 0.12, mouthY: 0.3, ink: INK });
          p.poly([[0, 0.7], [0.1, 0.5], [0, 0.44], [-0.08, 0.5]], Col.dark(SKIN, 0.25));
        },
      },
      body: { paint: (p) => p.fill(RUST).facets().stripes({ w: 0.1, gap: 0.16, c: CREAM, a: 0.85 }).band(-0.14, 0, INK) },
    },
    extras: [
      { name: 'hat', parent: 'head', at: [0, 1.12], z: 2.5, stiff: 3, lag: 0.35, shape: [[-0.7, 0], [0.7, 0], [0.3, 0.16], [0.12, 0.8], [-0.2, 0.72], [-0.34, 0.16]], paint: (p) => p.fill(TEAL).facets({ strength: 0.5 }).band(0.14, 0.26, OCHRE) },
    ],
  });
}

export default {
  title: 'A Small Play', kicker: 'A puppet play', byline: 'in one act', theme: 'carnival', stage: { w: 'auto', h: 13, frame: 'open' }, curtain: 'drop', /* or 'sides' */
  cast: (K) => ({ hero: K.puppet(wanderer(K)) }),
  acts: [
    {
      name: 'The Hill', mood: 'dusk',
      set: (K) => {
        const { S, flat } = K;
        K.place('meadow');   // the world round the action, chosen by where the scene happens (see references/places.md)
        const sun = flat({ name: 'sun', z: -6.5, x: 1.8, y: 7.5, hang: true, out: true, spin: 6, glow: true, edge: 'none', shape: S.star(12, 1.3, 0.95), paint: (p) => p.fill('#f6dfa4').circle(0, 0, 0.7, '#f2c26a') });
        return { sun };
      },
      beats: [
        { text: 'A traveller came over the hill at the end of a long day.', do: ({ hero }) => hero.enter('left', -1) },
        { text: 'And the sun, which had been waiting, came down for a closer look.', do: ({ hero, sun, sound, at }) => { sun.in(); sound.creak(); at(1.2, () => { hero.express('surprised'); hero.act('startle'); }); } },
        { text: '“Good evening,” said the traveller, because it is always best to be polite.', who: 'The traveller', do: ({ hero, at }) => { hero.express('happy'); hero.say(3); hero.act('bow'); at(2.2, () => hero.act('wave')); } },
      ],
    },
  ],
};
