// Looks for feathers: only what differs from the defaults.
export const presets = {
  firebird: { label: 'Firebird', description: 'Scarlet, orange and teal with gold tips.', params: {} },
  hummingbird: {
    label: 'Hummingbird', description: 'A gorget that is dark until it faces you, then blazes ruby and emerald.',
    params: { colors: ['#0b3a2a', '#0f7a4a', '#7a0f3a', '#c4142f'], pattern: 'height', shimmer: ['#ff1746', '#ff6a1a', '#d8f02a', '#07a56a'], iridescence: 0.95, flash: 0.75, mark: 'none', downColor: '#12201c', shaftColor: '#3a2a20', roughness: 0.42, gloss: 0.1, thin: 0.2, length: 2.4, width: 1.7, point: 0, fray: 0.25, splits: 0.15, shaft: 0.2, camber: 0.55, open: 0.13, curl: -0.1, messy: 0.12, limp: 0.1, glow: '#ff3a5a' },
  },
  peacock: {
    label: 'Peacock', description: 'Fans with bronze, turquoise and cobalt eyes.',
    params: { colors: ['#0f6b3a', '#2f9a3a', '#b0862a', '#0f8a7a'], shimmer: ['#39b54a', '#17a398', '#c9a227', '#7a3fa0'], iridescence: 0.45, mark: 'eye', markSize: 0.5, downColor: '#1c2a16', shaftColor: '#e8d9a8', roughness: 0.4, gloss: 0.15, length: 4.2, width: 2, point: 0, disc: 0.9, bare: 0.1, fray: 0.7, splits: 0.6, fluff: 0.3, shaft: 0.7, barbAngle: 0.8, open: 0.22, curl: 0.1, messy: 0.35, limp: 0.6, glow: '#8affc0' },
  },
  macaw: {
    label: 'Macaw', description: 'Clean bands of red, yellow, green and blue.',
    params: { colors: ['#0b3fae', '#1f8ae0', '#19a35a', '#ffd21f', '#f0281e', '#c2121f'], pattern: 'height', colorVariation: 0.1, run: 0.05, mark: 'none', shimmer: ['#ffd21f', '#19c37a', '#1f8aff'], iridescence: 0.08, downColor: '#5a1218', roughness: 0.42, gloss: 0.3, length: 3.1, width: 1.55, point: 0.35, asymmetry: 0.4, fray: 0.2, splits: 0.35, camber: 0.45, open: 0.14, curl: -0.1, glow: '#ffd21f' },
  },
  owl: {
    label: 'Owl', description: 'Soft cream and umber with fine bars.',
    params: { colors: ['#8a5a34', '#c98f55', '#ecc794', '#fff0d8'], mark: 'bars', markColor: '#4a2616', markAmount: 0.85, markSize: 0.42, markCount: 5, iridescence: 0, downColor: '#d9bd98', shaftColor: '#6a4228', roughness: 0.75, gloss: 0, thin: 0.7, length: 2.8, width: 1.5, point: 0.05, fray: 0.5, splits: 0.25, fluff: 0.12, camber: 0.4, open: 0.16, limp: 0.3, glow: '#ffcf8a', glowAmount: 0.3 },
  },
  swan: {
    label: 'Swan down', description: 'Weightless white tufts with cool and rosy shade.',
    params: { colors: ['#ffffff', '#f4f8ff', '#dfeaff', '#fff6ea'], pattern: 'random', colorVariation: 0.3, mark: 'none', iridescence: 0, downColor: '#a9bdd8', shaftColor: '#ffffff', roughness: 0.85, gloss: 0, thin: 0.9, barbRelief: 0.4, barbs: 40, depth: 0.55, length: 2.6, width: 1.7, point: 0, fray: 0.9, splits: 1, fluff: 0.95, shaft: 0.35, barbAngle: 0.9, open: 0.4, curl: 0.9, messy: 0.7, limp: 0.8, ruffle: 0.45, glow: '#ffe6c8', glowAmount: 0.3 },
  },
  flamingo: {
    label: 'Flamingo', description: 'Ruffled plumes from shell pink to hot coral.',
    params: { colors: ['#ff2f6a', '#ff5a5f', '#ff8f7a', '#ffc4b0'], mark: 'tip', markColor: '#ffe0d0', markAmount: 0.45, markSize: 0.35, iridescence: 0, downColor: '#c21f4f', shaftColor: '#ffd0c4', roughness: 0.6, gloss: 0, thin: 1, length: 3.3, width: 1.7, point: 0.1, fray: 0.7, splits: 0.6, fluff: 0.4, open: 0.42, curl: 1.1, messy: 0.45, limp: 0.7, ruffle: 0.5, glow: '#ff9a7a' },
  },
  rooster: {
    label: 'Rooster hackle', description: 'Long lances of gold and copper over oil green.',
    params: { colors: ['#0c4a3a', '#7a1f10', '#e0641a', '#ffc23a'], pattern: 'clouds', run: 0.4, colorVariation: 0.3, mark: 'flame', markColor: '#2a0c10', markAmount: 0.8, markSize: 0.35, shimmer: ['#ffc23a', '#ff7a1f', '#3fae6a', '#2a5aa8'], iridescence: 0.35, downColor: '#2a1410', shaftColor: '#ffdc90', roughness: 0.34, gloss: 0.5, length: 5, width: 1.25, point: 0.95, fray: 0.55, splits: 0.4, shaft: 0.5, barbAngle: 0.45, camber: 0.3, open: 0.17, curl: -0.15, messy: 0.3, droop: 0.25, limp: 0.55, glow: '#ffb03a' },
  },
  raven: {
    label: 'Raven', description: 'Black that turns violet, blue and green.',
    params: { colors: ['#07080f', '#0c0f1c', '#10101c'], mark: 'none', shimmer: ['#1b2f8f', '#0f7f9a', '#1fae7a', '#8a3fc0'], iridescence: 0.62, flash: 0.85, downColor: '#050507', shaftColor: '#1a1a22', roughness: 0.3, gloss: 0.7, thin: 0.05, length: 3, width: 1.7, point: 0.3, asymmetry: 0.3, fray: 0.3, splits: 0.4, camber: 0.5, open: 0.15, glow: '#5ad0ff', glowAmount: 0.8 },
  },
  guinea: {
    label: 'Guinea fowl', description: 'Slate and plum, pearled with white dots.',
    params: { colors: ['#0a1020', '#111d33', '#231737', '#0b3a48'], mark: 'spots', markColor: '#fff6e6', markSize: 0.3, markCount: 5, shimmer: ['#24427a', '#4d2c70', '#12707e'], iridescence: 0.12, downColor: '#080a12', shaftColor: '#5a6078', roughness: 0.62, gloss: 0.15, thin: 0.15, length: 2.7, width: 1.6, point: 0, fray: 0.3, splits: 0.2, open: 0.15, glow: '#7ad8ff' },
  },
  laced: {
    label: 'Gold laced', description: 'Amber feathers, each drawn round with black.',
    params: { colors: ['#a8420a', '#e0740f', '#ffa82a', '#ffcf73'], mark: 'lace', markColor: '#081210', markAmount: 1, markSize: 0.42, shimmer: ['#ffb02a', '#2fae7a', '#1f6a9a'], iridescence: 0.06, downColor: '#3a2414', shaftColor: '#ffe6b0', roughness: 0.45, gloss: 0.12, length: 2.5, width: 1.7, point: 0.12, fray: 0.15, splits: 0.12, camber: 0.5, open: 0.15, messy: 0.12, glow: '#ffc04a' },
  },
  kingfisher: {
    label: 'Kingfisher', description: 'Electric turquoise against burnt orange.',
    params: { colors: ['#c93a06', '#ff6408', '#ff7a14', '#06a5c4', '#0a46c8'], pattern: 'clouds', patternScale: 1.2, colorVariation: 0.08, shimmer: ['#12e0d8', '#1f9fff', '#2a4fe8'], iridescence: 0.08, mark: 'none', downColor: '#2a1a24', shaftColor: '#0c2a4a', roughness: 0.4, gloss: 0.25, length: 2.9, width: 1.4, point: 0.45, fray: 0.4, splits: 0.3, open: 0.14, glow: '#3af0ff' },
  },
  ostrich: {
    label: 'Ostrich plume', description: 'Long loose plumes that nod and trail, in plum and apricot.',
    params: { colors: ['#4a0f3f', '#a81f5a', '#f0603f', '#ffb77a'], mark: 'none', run: 0.45, colorVariation: 0.3, iridescence: 0, downColor: '#2f0a2a', shaftColor: '#ffd9b0', roughness: 0.8, gloss: 0, thin: 1, barbs: 46, barbRelief: 0.5, length: 6, width: 2.3, point: 0.1, bare: 0.1, fray: 1, splits: 1, fluff: 0.85, shaft: 0.4, barbAngle: 1, open: 0.5, curl: 1.5, messy: 0.6, droop: 0.8, limp: 1, ruffle: 0.4, glow: '#ff9a6a' },
  },
};
