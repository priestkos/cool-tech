// Looks for strands: only what differs from the defaults.
export const presets = {
  anemone: { label: 'Moon anemone', description: 'Violet flesh with light inside, and drops of lime, red and sky.', params: {} },
  fox: {
    label: 'Fox fur', description: 'Dense russet coat with a dark undercoat and cream tips.',
    params: {
      colors: ['#8f2606', '#d9480a', '#ff7a1a', '#ffdcaa'], tips: ['#ffe9c4', '#ffb65c', '#ff9a3c'], root: '#7a2a0c', tipTint: 0.55, bands: 0, shift: 0.12, colorVariation: 0.25,
      roughness: 0.55, wet: 0, sheen: 0.35, flesh: 0.45, inner: 0, sparks: 0, tipGlow: 0, underglow: 0, glow: '#ffb04a', glowAmount: 0.35, depth: 0.42,
      length: 5.2, thickness: 0.115, taper: 0.9, tuft: 7, tip: 'taper', long: 0.12, longer: 1.35, lay: 1.1, curl: 0.45, tangle: 0.28, clump: 0.9, clumpScale: 1.2, droop: 0.25, sway: 0.18, push: 0.25, limp: 0.35, swell: 0,
    },
  },
  meadow: {
    label: 'Meadow', description: 'Creased blades in spring green and straw, moving like a field in wind.',
    params: {
      colors: ['#1f7a2e', '#4fae2a', '#a6d62f', '#f2d64b'], tips: ['#f7e36a', '#d9f06a', '#ff9d5c'], root: '#0b3320', tipTint: 0.45, bands: 0.12, bandCount: 12, shift: 0.3, colorVariation: 0.4,
      roughness: 0.42, wet: 0.15, sheen: 0, flesh: 1.1, inner: 0, sparks: 0, tipGlow: 0, underglow: 0, glow: '#eaff7a', glowAmount: 0.3,
      length: 5.5, thickness: 0.34, taper: 0.95, flat: 0.95, tuft: 4, tip: 'taper', long: 0.1, longer: 1.4, lay: 0.25, curl: 1.0, tangle: 0.5, clump: 0.45, droop: 0.5, sway: 0.5, push: 0.4, limp: 0.45, swell: 0,
    },
  },
  kraken: {
    label: 'Kraken', description: 'Heavy wet tentacles with two rows of suckers.',
    params: {
      colors: ['#0b5a6b', '#0fa08f', '#e2603a', '#ffb24d'], tips: ['#ffd9a8', '#ffc0a0'], root: '#06202e', tipTint: 0.15, pattern: 'clouds', bands: 0.35, bandCount: 34, shift: 0.45, colorVariation: 0.3,
      roughness: 0.35, wet: 1, flesh: 0.5, sheen: 0, suckers: 1, inner: 0.03, sparks: 0.15, tipGlow: 0.05, underglow: 0.05, glow: '#5affd8', glowAmount: 0.8,
      length: 7.5, thickness: 1.15, taper: 0.96, tip: 'taper', long: 0.12, longer: 1.5, lay: 0.5, curl: 2.9, tangle: 0.6, clump: 0.1, droop: 0.3, sway: 0.7, push: 0.5, limp: 0.75, swell: 0.6,
    },
  },
  fibre: {
    label: 'Fibre optics', description: 'Dark glass threads that carry cyan, amber and rose to their ends.',
    params: {
      colors: ['#020508', '#030b10', '#05070c', '#0a0508'], tips: ['#27e0ff', '#ffb02e', '#ff4f8b', '#d9fff2'], root: '#020608', tipTint: 0, bands: 0, shift: 0.1,
      roughness: 0.3, wet: 0.35, flesh: 0.05, inner: 0.04, sparks: 1.6, tipGlow: 2.3, underglow: 0, glow: '#35d6ff', glowAmount: 1.8,
      length: 6.5, thickness: 0.09, taper: 0.1, tuft: 2, tip: 'ball', tipSize: 4.6, long: 0.1, longer: 1.3, lay: 0.3, curl: 0.9, tangle: 0.45, clump: 0.15, droop: 0.45, sway: 0.3, push: 0.5, limp: 0.55, swell: 0,
    },
  },
  polyps: {
    label: 'Cup polyps', description: 'Fat coral polyps with open mouths, tangerine on turquoise.',
    params: {
      colors: ['#0a8f93', '#19c3a6', '#7fe0a0', '#ffe08a'], tips: ['#ff6a2b', '#ff8f3a', '#ff4a6a'], root: '#063d4d', tipTint: 0.5, bands: 0.25, bandCount: 9, shift: 0.25,
      roughness: 0.45, wet: 0.7, flesh: 0.9, inner: 0.08, sparks: 0.2, tipGlow: 0.18, underglow: 0.15, glow: '#ffd36b',
      length: 2.3, thickness: 0.62, taper: 0.25, tip: 'cup', tipSize: 1.35, long: 0.12, longer: 1.5, lay: 0.2, curl: 0.35, tangle: 0.3, clump: 0.25, droop: 0, sway: 0.4, push: 0.6, limp: 0.45, swell: 0.7, size: 1.05, variation: 0.35,
    },
  },
  staghorn: {
    label: 'Staghorn coral', description: 'Branching antlers of rose and apricot with pale growing ends.',
    params: {
      colors: ['#b3124e', '#e8323f', '#ff6a36', '#ffad4a'], tips: ['#ffd9a6', '#ffc2b0'], root: '#3d0a30', tipTint: 0.7, bands: 0, relief: 0.8, shift: 0.3,
      roughness: 0.62, wet: 0.2, flesh: 0.6, inner: 0.02, sparks: 0, tipGlow: 0.06, underglow: 0.05, glow: '#ff9fb0', glowAmount: 0.7,
      length: 5.2, thickness: 0.44, taper: 0.45, tip: 'round', branches: 6, layout: 'spiral', branchLength: 0.42, branchAngle: 0.95, long: 0.1, longer: 1.3, lay: 0.2, curl: 0.4, tangle: 0.45, clump: 0, droop: 0, sway: 0.05, push: 0.06, limp: 0.05, swell: 0.1, flex: 0.35,
    },
  },
  moss: {
    label: 'Star moss', description: 'Soft cushions of feathered green with rust-red stems.',
    params: {
      colors: ['#1d6b34', '#3f9e2f', '#8fcf3c', '#d8ee6a'], tips: ['#eaff8f', '#c9f26a'], root: '#3d1c12', tipTint: 0.5, bands: 0, shift: 0.35, colorVariation: 0.3,
      roughness: 0.6, wet: 0.12, flesh: 1, sheen: 0.12, inner: 0, sparks: 0, tipGlow: 0, underglow: 0, glow: '#d8ff7a', glowAmount: 0.35,
      length: 2.7, thickness: 0.16, taper: 0.8, flat: 0.8, tip: 'taper', branches: 20, layout: 'spiral', branchLength: 0.5, branchWidth: 1.9, branchAngle: 1.0, long: 0.08, longer: 1.35, lay: 0.25, curl: 0.4, tangle: 0.5, clump: 0.5, droop: 0, sway: 0.12, push: 0.2, limp: 0.2, swell: 0,
    },
  },
  dandelion: {
    label: 'Dandelion', description: 'Stalks that open into parasols of white down.',
    params: {
      colors: ['#c98a3a', '#e8c27a', '#fff0cf', '#ffffff'], tips: ['#ffffff', '#fff4d9'], root: '#5a3a12', tipTint: 0.6, pattern: 'random', bands: 0, shift: 0.5, colorVariation: 0.3,
      roughness: 0.6, wet: 0, flesh: 1.1, sheen: 0.5, inner: 0, sparks: 0, tipGlow: 0.02, underglow: 0, glow: '#ffe6a8', glowAmount: 0.4, depth: 0.7,
      length: 5, thickness: 0.075, taper: 0.5, tip: 'ball', tipSize: 1.1, branches: 22, branchWidth: 1.0, layout: 'crown', branchLength: 0.4, branchAngle: 1.2, long: 0.06, longer: 1.25, lay: 0.05, curl: 0.1, tangle: 0.28, clump: 0, droop: 0, sway: 0.25, push: 0.3, limp: 0.25, swell: 0,
    },
  },
  merino: {
    label: 'Merino', description: 'Corkscrew wool in cream, rose and pistachio.',
    params: {
      colors: ['#fff1dc', '#ffd2c4', '#ff9fa8', '#a8d8a0'], tips: ['#fff8ea', '#ffe6da'], root: '#a5604f', tipTint: 0.35, bands: 0, shift: 0.1, colorVariation: 0.2, patternScale: 1.4,
      roughness: 0.9, wet: 0, flesh: 0.5, sheen: 0.7, inner: 0, sparks: 0, tipGlow: 0, underglow: 0, glow: '#ffd9b0', glowAmount: 0.3, depth: 0.85,
      length: 3.8, thickness: 0.2, taper: 0.4, tuft: 3, tip: 'round', coils: 5, coilWidth: 0.4, long: 0.1, longer: 1.25, lay: 0.7, curl: 0.9, tangle: 0.7, clump: 0.4, droop: 0.5, sway: 0.15, push: 0.2, limp: 0.5, swell: 0,
    },
  },
  urchin: {
    label: 'Sea urchin', description: 'Hard ringed spines, plum and ivory.',
    params: {
      colors: ['#5b1457', '#a3246f', '#ee6a5a', '#ffd9b0'], tips: ['#fff2dc', '#ffd9c8'], root: '#24071f', tipTint: 0.5, pattern: 'bands', patternScale: 0.5, bands: 1, bandCount: 8, shift: 0.3,
      roughness: 0.32, wet: 0.7, flesh: 0.3, inner: 0, sparks: 0, tipGlow: 0, underglow: 0.12, glow: '#ff6fae', glowAmount: 1,
      length: 5.6, thickness: 0.5, taper: 0.93, tip: 'taper', long: 0.16, longer: 1.7, lay: 0.05, curl: 0, tangle: 0.32, clump: 0, droop: 0, sway: 0.05, push: 0.55, limp: 0, swell: 0, flex: 0.6,
    },
  },
  sundew: {
    label: 'Sundew', description: 'Green to crimson hairs, each holding a drop of dew.',
    params: {
      colors: ['#7fbf2f', '#c9d64a', '#ff7a4a', '#e0264f'], tips: ['#ff1f45', '#ff5a4a', '#ff9a4f'], root: '#12380f', tipTint: 0, pattern: 'height', bands: 0.1, shift: 0.7, colorVariation: 0.15,
      roughness: 0.3, wet: 1, flesh: 1.1, pearl: 0.25, inner: 0.05, sparks: 0, tipGlow: 0.12, underglow: 0.05, glow: '#ffc46b', glowAmount: 0.8,
      length: 4.2, thickness: 0.17, taper: 0.45, tip: 'ball', tipSize: 3.1, long: 0.15, longer: 1.5, lay: 0.2, curl: 0.9, tangle: 0.35, clump: 0.15, droop: 0.15, sway: 0.25, push: 0.4, limp: 0.45, swell: 0.4,
    },
  },
  fringe: {
    label: 'Bead fringe', description: 'Hanging strings of glass beads in turquoise, coral and gold.',
    params: {
      colors: ['#007f8f', '#06b39a', '#ffab12', '#f0342a'], tips: ['#ffc22e', '#ff5236', '#19c9b4'], root: '#0a3a48', tipTint: 0.2, pattern: 'random', bands: 0, shift: 0.5, colorVariation: 0.2,
      roughness: 0.25, wet: 0.8, flesh: 0.8, pearl: 0.3, inner: 0.06, sparks: 0.3, tipGlow: 0.1, underglow: 0.05, glow: '#fff0b0',
      length: 6.4, thickness: 0.44, taper: 0.15, tip: 'drop', tipSize: 1.2, beads: 9, long: 0.1, longer: 1.25, lay: 0.2, curl: 0, tangle: 0.2, clump: 0, droop: 1.7, sway: 0.4, push: 0.3, limp: 0.8, swell: 0.1,
    },
  },
};
