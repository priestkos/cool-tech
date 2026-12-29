// What people can set on forms, on the stage and on an object, in the same format as the parameters of materials and fields.
// Interfaces, documentation and agents read these, so that nobody has to keep a second list. Types beyond those of params.js: 'text' (one or more lines).
import { MOTIONS, SKELETONS } from './forms/body.js';
import { TERRAINS } from './forms/geometry.js';
import { ENVIRONMENTS } from './core/environment.js';

const num = (value, min, max, label, help = '', group = 'Shape', step = 0.01) => ({ type: 'number', min, max, step, default: value, label, help, group });
const pick = (options, value, label, help = '', group = 'Shape') => ({ type: 'select', options, default: value, label, help, group });
const flag = (value, label, help = '', group = 'Shape') => ({ type: 'bool', default: value, label, help, group });
const tone = (value, label, help = '', group = 'Colour') => ({ type: 'color', default: value, label, help, group });
const vec = (value, label, help = '', group = 'Place') => ({ type: 'vec3', default: value, label, help, group });
const detail = num(1, 0.4, 2, 'Fineness', 'More points in the shape under the matter. Takes longer to build.', 'Making');
const solid = { depth: num(0.3, 0.04, 1.5, 'Depth', 'How thick it is.'), round: num(0.7, 0, 1, 'Rounded edges', '0: cut with a knife. 1: soft like bread.'), puff: num(0, 0, 1, 'Pillow', 'The faces bulge outwards.'), detail };
const shape = (label, description, schema) => ({ label, description, spec: { type: 'sdf', shape: label.toLowerCase() }, schema: { ...schema, detail } });

/** Every form with a label, a sentence, its schema and `spec`: the plain data that makes it. */
export const formSchemas = {
  text: { label: 'Word', description: 'Anything you can type.', schema: { text: { type: 'text', default: 'Hello', label: 'Your words', help: 'Enter starts a new line.', group: 'Words' }, size: num(1, 0.2, 3, 'Letter height', '', 'Words'), weight: num(900, 100, 900, 'Weight', 'How bold the letters are, if the typeface has it.', 'Words', 100), spacing: num(0.02, -0.1, 0.5, 'Letter spacing', '', 'Words'), leading: num(1.02, 0.7, 2, 'Line spacing', '', 'Words'), font: { type: 'text', default: '', label: 'Typeface', help: 'Any typeface on this computer. Empty: the heavy one the system has.', group: 'Words' }, ...solid } },
  heart: { label: 'Heart', description: 'Full, with a real cleft.', schema: { puff: num(1, 0.4, 1.8, 'Fullness', 'How thick it is.'), detail } },
  sphere: { label: 'Sphere', description: 'A ball.', schema: { radius: num(1, 0.1, 3, 'Radius'), squash: num(1, 0.2, 2, 'Height', 'Below 1: flat like a pebble. Above: an egg.'), detail } },
  box: { label: 'Box', description: 'A block with rounded edges.', schema: { size: vec([1.4, 1.4, 1.4], 'Size', 'Width, height and depth.', 'Shape'), round: num(0.14, 0, 0.7, 'Rounded edges'), detail } },
  torus: { label: 'Wreath', description: 'A round ring.', schema: { radius: num(0.8, 0.2, 2, 'Radius'), tube: num(0.32, 0.03, 0.8, 'Thickness'), detail } },
  torusKnot: { label: 'Knot', description: 'A rope that never ends.', schema: { p: num(2, 1, 7, 'Turns around', '', 'Shape', 1), q: num(3, 1, 9, 'Turns through', '', 'Shape', 1), radius: num(0.72, 0.3, 1.5, 'Radius'), tube: num(0.26, 0.04, 0.5, 'Thickness'), detail } },
  ring: { label: 'Ring', description: 'A flat band, standing.', schema: { radius: num(0.9, 0.3, 2, 'Radius'), width: num(0.34, 0.05, 1.5, 'Width'), thickness: num(0.12, 0.03, 0.5, 'Thickness'), detail } },
  flower: shape('Flower', 'Petals round a heart.', { petals: num(9, 3, 16, 'Petals', '', 'Shape', 1), reach: num(1.1, 0.4, 1.8, 'Petal length'), core: num(0.3, 0.1, 0.8, 'Heart'), thickness: num(0.14, 0.05, 0.4, 'Thickness'), point: num(1.3, 0.5, 3, 'Slender', 'Higher: narrow petals with room between them.'), cup: num(0.22, -0.4, 0.8, 'Cup', 'Petals bend towards you.'), phase: num(0.2, 0, 3.14, 'Turned') }),
  star: shape('Star', 'With as many points as you like.', { points: num(5, 3, 12, 'Points', '', 'Shape', 1), reach: num(1.1, 0.4, 1.8, 'Size'), waist: num(0.5, 0.2, 0.9, 'Waist', 'Low: thin rays. High: nearly round.'), thickness: num(0.34, 0.08, 0.8, 'Thickness'), soft: num(0.08, 0.02, 0.2, 'Soft edges') }),
  fruit: shape('Fruit', 'Ribs from pole to pole: orange, pumpkin or melon.', { segments: num(8, 3, 16, 'Segments', '', 'Shape', 1), ribs: num(0.17, 0, 0.5, 'Ribs', 'How deep the furrows are.'), height: num(0.82, 0.3, 1.6, 'Height'), dimple: num(0.2, 0, 0.5, 'Dimple'), round: num(0.7, 0.3, 2, 'Rib shape') }),
  lens: shape('Lens', 'A round cushion that faces you.', { width: num(1.1, 0.4, 2, 'Width'), thickness: num(0.5, 0.05, 1.5, 'Thickness') }),
  drop: shape('Drop', 'About to fall.', { height: num(1.25, 0.5, 2, 'Height'), width: num(0.72, 0.2, 1.4, 'Width'), point: num(1.6, 0.6, 3, 'Point') }),
  moon: shape('Moon', 'A crescent.', { radius: num(1.05, 0.4, 1.8, 'Radius'), bite: num(0.86, 0.5, 1.1, 'Bite', 'Size of the piece that is missing.'), shift: num(0.5, 0.1, 1, 'Phase', 'Where the bite is taken.'), thickness: num(0.36, 0.1, 0.8, 'Thickness') }),
  cloud: shape('Cloud', 'Billows on a level base.', { puffs: num(7, 2, 14, 'Billows', '', 'Shape', 1), width: num(1.15, 0.5, 2, 'Width'), height: num(0.62, 0.3, 1.2, 'Height'), seed: num(3, 1, 40, 'Another one', 'Every number is another cloud.', 'Shape', 1) }),
  leaf: shape('Leaf', 'With a ridge down the middle.', { length: num(1.25, 0.5, 2, 'Length'), width: num(0.62, 0.2, 1.2, 'Width'), thickness: num(0.1, 0.04, 0.3, 'Thickness'), curl: num(0.35, -0.6, 0.8, 'Curl'), fold: num(0.25, -0.5, 0.8, 'Fold') }),
  body: { label: 'Body', description: 'A figure that moves: a person, an animal, a serpent.', schema: { skeleton: pick(Object.keys(SKELETONS), 'human', 'Who', '', 'Figure'), thickness: num(1, 0.6, 1.8, 'Build', 'Slender or strong.', 'Figure'), detail } },
  terrain: { label: 'Hills', description: 'Ground with a shape.', schema: { height: pick(Object.keys(TERRAINS), 'hills', 'Landscape', '', 'Ground'), amount: num(1, 0, 3, 'Height', '', 'Ground'), size: num(8, 1, 40, 'Size', 'Length of one side.', 'Ground', 0.1), detail } },
  plane: { label: 'Sheet', description: 'A flat sheet, lying or standing.', schema: { size: num(4, 0.5, 40, 'Size', 'Length of one side.', 'Shape', 0.1), facing: pick(['up', 'front'], 'up', 'Faces'), height: pick(Object.keys(TERRAINS), 'flat', 'Relief'), amount: num(1, 0, 3, 'Relief height'), detail } },
  tube: { label: 'Tube', description: 'A tube along a line of points.', schema: { radius: num(0.16, 0.02, 0.6, 'Thickness'), taper: num(0, 0, 1, 'Taper', 'Thinner towards the end.'), detail } },
  revolve: { label: 'Vase', description: 'A profile turned on a wheel.', schema: { detail } },
  svg: { label: 'Drawing', description: 'An SVG file or path as a solid.', schema: { size: num(2, 0.3, 5, 'Size', 'Length of the longer side.', 'Drawing'), ...solid } },
  image: { label: 'Picture', description: 'A photograph whose bright parts stand out; matter takes its colours.', schema: { mode: pick(['relief', 'cutout'], 'relief', 'Made into', 'relief: a sheet with hills. cutout: the visible part of a clear picture, as a solid.', 'Picture'), height: num(2, 0.3, 5, 'Size', '', 'Picture'), relief: num(0.18, 0, 1, 'Relief', 'How far bright parts stand out.', 'Picture'), depth: num(0.2, 0.02, 1, 'Depth of a cutout', '', 'Picture'), detail } },
  glb: { label: 'Model', description: 'A 3D file (.glb).', schema: { fit: num(2, 0.3, 6, 'Size', 'Length of its longest side.', 'Model') } },
};

/** Movements a body can make, by skeleton. */
export const motionNames = (skeleton = 'human') => Object.keys(MOTIONS[skeleton] || {});

/** The stage by part: light and surroundings (`env`), camera and picture (`post`). Keys are paths below that part. */
export const stageSchemas = {
  env: {
    label: 'Light', description: 'Where the light comes from and what lies behind.', presets: Object.fromEntries(Object.entries(ENVIRONMENTS).map(([k, e]) => [k, { label: e.label }])),
    schema: {
      'sun.dir': { ...vec([0.6, 0.7, 0.4], 'Direction', 'Drag the light over the dome.', 'Key light'), direction: true }, 'sun.intensity': num(4, 0, 12, 'Strength', '', 'Key light', 0.1), 'sun.color': tone('#ffecd2', 'Colour', '', 'Key light'), 'sun.size': num(0.08, 0.005, 0.4, 'Softness', 'Large lights throw soft shadows.', 'Key light', 0.005),
      fill: num(0.38, 0, 1, 'Fill', 'Light in the shadows.', 'Surroundings'), 'sky.0': tone('#b9ccff', 'Sky', 'Light from above.', 'Surroundings'), 'sky.1': num(0.6, 0, 3, 'Sky strength', '', 'Surroundings'), 'horizon.0': tone('#a9aee0', 'Horizon', 'Light from the sides.', 'Surroundings'), 'horizon.1': num(0.6, 0, 3, 'Horizon strength', '', 'Surroundings'), 'ground.0': tone('#5c4a80', 'Ground', 'Light from below.', 'Surroundings'), 'ground.1': num(0.5, 0, 3, 'Ground strength', '', 'Surroundings'),
      'background.inner': tone('#8d9bd6', 'Middle', 'The colour behind the subject.', 'Backdrop'), 'background.outer': tone('#272a5e', 'Edge', 'The colour it falls off to.', 'Backdrop'), 'background.floor': tone('#3b3c74', 'Floor', '', 'Backdrop'), 'background.haze': tone('#ffb59c', 'Haze', 'The glow along the horizon.', 'Backdrop'), 'background.hazeAmount': num(0.4, 0, 1.5, 'Haze amount', '', 'Backdrop'),
      'background.reach': num(0.42, 0.1, 1.5, 'Glow size', 'How far the middle colour reaches.', 'Backdrop'), 'background.clouds': num(0.4, 0, 2.5, 'Clouds', '', 'Backdrop'), 'background.dust': num(0.3, 0, 2, 'Dust in the air', '', 'Backdrop'), 'background.pool': num(0.3, 0, 1, 'Pool of light', 'A lit patch on the floor.', 'Backdrop'),
      'background.orb.intensity': num(0, 0, 4, 'Brightness', '0: there is none.', 'Sun or moon in the sky'), 'background.orb.size': num(0.1, 0.02, 0.4, 'Size', '', 'Sun or moon in the sky', 0.005), 'background.orb.soft': num(0.05, 0.01, 1.2, 'Soft edge', '', 'Sun or moon in the sky'), 'background.orb.color': tone('#fff2d2', 'Colour', '', 'Sun or moon in the sky'), 'background.orb.dir': vec([0.1, 0.1, -1], 'Place', 'Direction seen from the middle of the stage.', 'Sun or moon in the sky'),
    },
  },
  camera: {
    label: 'Camera', description: 'Drag on the picture to turn, wheel or pinch to come closer.',
    schema: { fov: num(33, 8, 90, 'Lens', 'Low: a long lens, calm and flat. High: wide, close and dramatic.', 'Lens', 0.5), aperture: num(0, 0, 0.2, 'Blur', 'Soft in front of and behind the point in focus.', 'Lens', 0.002), position: vec([0, 0.3, 4], 'Stands at', '', 'Place'), target: vec([0, 0, 0], 'Looks at', '', 'Place') },
  },
  post: {
    label: 'Picture', description: 'The last touch, as in a darkroom.',
    schema: { exposure: num(1, 0.2, 3, 'Exposure', '', 'Picture'), contrast: num(1, 0.6, 1.6, 'Contrast', '', 'Picture'), saturation: num(1, 0, 1.8, 'Saturation', '', 'Picture'), bloom: num(0.35, 0, 1.5, 'Bloom', 'Bright parts glow.', 'Picture'), vignette: num(0.2, 0, 1, 'Dark corners', '', 'Picture'), grain: num(0, 0, 1, 'Film grain', '', 'Picture'), ao: num(1, 0, 2, 'Contact shadows', 'Darkness where things meet.', 'Picture') },
  },
};

/** Where an object stands. */
export const placeSchema = { position: vec([0, 0, 0], 'Position'), rotation: vec([0, 0, 0], 'Turn', 'In radians: a half turn is 3.14.'), scale: num(1, 0.1, 4, 'Size', '', 'Place') };
