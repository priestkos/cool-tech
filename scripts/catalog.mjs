// Curated metadata for live Cloudflare Pages playgrounds (81 deployed slugs).
// Descriptions are sourced from each app's README.md (or tracking) in the monorepo.

export const FALLBACK_CATEGORY = "Playgrounds"

export const CATEGORY_ORDER = [
  "3D, Shaders & WebGPU",
  "Visual VFX & Generative Art",
  "Simulations & Worlds",
  "Maps, Terrain & Spatial",
  "Audio, Music & Voice",
  "UI Kits & Motion",
  "Diagrams, Docs & Canvases",
  "Developer & Security Tools",
]

/** @type {Record<string, { category: string, description: string }>} */
export const APP_CATALOG = Object.create(null)

const entries = [
  [
    "air-schlieren-lab",
    "3D, Shaders & WebGPU",
    "Run Air WebGPU schlieren on mock heat plumes or a live webcam with dot-screen tracking.",
  ],
  [
    "daedala-sim-lab",
    "3D, Shaders & WebGPU",
    "Step through vendored Daedala WebGPU growth, destruction, and erosion scene packs.",
  ],
  [
    "directed-lighting-lab",
    "3D, Shaders & WebGPU",
    "Toggle directed-lighting WebGPU rigs, seven looks, post stack, and god-ray controls.",
  ],
  [
    "directed-ocean-lab",
    "3D, Shaders & WebGPU",
    "Drive FFT ocean wind presets in the vendored directed-ocean demo with live controls.",
  ],
  [
    "forma-pipe-lab",
    "3D, Shaders & WebGPU",
    "Edit Sculta pipe scripts, scrub pipeline stages, preview in three.js, export GLB or STL.",
  ],
  [
    "gaussian-splat-lite-lab",
    "3D, Shaders & WebGPU",
    "View bundled splats, load PLY or RAD, switch WebGPU or WebGL2, convert formats in-browser.",
  ],
  [
    "gelatin-engine-lab",
    "3D, Shaders & WebGPU",
    "Author Gelatin procedural materials and switch WebGPU, WebGL, or software renderers.",
  ],
  [
    "bones-scene-lab",
    "3D, Shaders & WebGPU",
    "Pick Blood-built Bones browser scenes, edit text recipes, scrub seed, read FPS.",
  ],
  [
    "glsl-studies-lab",
    "3D, Shaders & WebGPU",
    "Search the GLSL Studies shader catalog and render each study with StudyRenderer.",
  ],
  [
    "mazat-character-editor-lab",
    "3D, Shaders & WebGPU",
    "Edit 3D characters in a slim vendored Mazat studio build with a curated asset library.",
  ],
  [
    "mote-planet-lab",
    "3D, Shaders & WebGPU",
    "Fly a WebGPU Earth built from GPU Gaussian splats without trained models or tiles.",
  ],
  [
    "neural-clouds-lab",
    "3D, Shaders & WebGPU",
    "Scrub a WebGL2 cumulus flight, compare direct vs neural scattering, and try sun-angle presets.",
  ],
  [
    "openbone-player-lab",
    "3D, Shaders & WebGPU",
    "Play OpenBone sample rigs with state machines, skins, speed buses, and canvas renderers.",
  ],
  [
    "procedural-gems-lab",
    "3D, Shaders & WebGPU",
    "Pick mineral, cut, and seed, view WebGL2 gems with scroll morph and PNG export.",
  ],
  [
    "shaders-layer-lab",
    "3D, Shaders & WebGPU",
    "Stack shaders.com WebGPU layers, tune registry props, load presets, copy React JSX.",
  ],
  [
    "ultra-text-lab",
    "3D, Shaders & WebGPU",
    "Render live HTML into WebGPU 3D text with ultra-text presets and stress readouts.",
  ],
  [
    "ufo-lenses-lab",
    "3D, Shaders & WebGPU",
    "Compare ufo-lenses vintage bokeh to disk blur with six lens picks, sliders, and click-to-focus.",
  ],
  [
    "alembic-ornament-studio",
    "Visual VFX & Generative Art",
    "Pick seeded woodcut SVG frames and ornaments, preview on cards, export PNG or SVG.",
  ],
  [
    "explainer-video-style-lab",
    "Visual VFX & Generative Art",
    "Browse 132 explainer-video style presets with search, transport, aspect toggle, WebM export.",
  ],
  [
    "fabric-kit-material-lab",
    "Visual VFX & Generative Art",
    "Toggle Fabric Kit fabric, dither, and goo components with effect switches and tuning sliders.",
  ],
  [
    "fireyjs-fire-lab",
    "Visual VFX & Generative Art",
    "Pick FireyJS hearth, lava, and rocket fire scenes in Three.js with wind and stereo sound.",
  ],
  [
    "gradient-playground",
    "Visual VFX & Generative Art",
    "Try free gradients.sh hero backgrounds live, tune colors, copy shadcn install commands.",
  ],
  [
    "living-materials-lab",
    "3D, Shaders & WebGPU",
    "Drive vendored living-materials WebGPU stages: word forms, presets, environments, and pointer fields.",
  ],
  [
    "koipond-lab",
    "Visual VFX & Generative Art",
    "Run full-viewport KoiPond with look picker, props panel, feed tab, and hero embed.",
  ],
  [
    "papercraft-studio",
    "Visual VFX & Generative Art",
    "Run papercraft countryside pop-up in 3D or 2D with fold scrub, tilt-shift, PNG export.",
  ],
  [
    "pixelfx-forge",
    "Visual VFX & Generative Art",
    "Browse 244 pixelfx game effects, recolor palettes, act in arena, export PNG sheets.",
  ],
  [
    "puppet-theater-lab",
    "Visual VFX & Generative Art",
    "Wrap vendored Puppet Theater stage kit with React controls and example puppet scripts.",
  ],
  [
    "stained-glass-vfx-lab",
    "Visual VFX & Generative Art",
    "Play pinned stained-glass-game-vfx sequence with effect toggles, backend badge, and mute.",
  ],
  [
    "wateryjs-lab",
    "Visual VFX & Generative Art",
    "Browse 21 WateryJS water studies on Three.js WebGPU or WebGL2 with scene deep links.",
  ],
  [
    "allweatherjs-storm-lab",
    "Simulations & Worlds",
    "Scrub storm fronts over a valley with wind, seasons, lightning, thunder, and wetness readouts.",
  ],
  [
    "frostwind-world-lab",
    "Simulations & Worlds",
    "Compile Frostwind biomes from deterministic seeds with scale tables and WebGL renders.",
  ],
  [
    "inkworks-drafting-lab",
    "Simulations & Worlds",
    "Host the Inkworks mechanism kit with phase balloon panel and mirrored pump playback.",
  ],
  [
    "nedo-sim-lab",
    "Simulations & Worlds",
    "Switch NeDO-Web-Sim Atelier and Gelée scenes with precision toggles and frame-time HUD.",
  ],
  [
    "swash-beach-lab",
    "Simulations & Worlds",
    "Explore Swash WebGPU ocean, surf, and sand with quality and pointer-lock query flags.",
  ],
  [
    "weedsjs-meadow-lab",
    "Simulations & Worlds",
    "Tweak WeedsJS biomes, row crops, grass styles, wind, LOD, and rolling-ball contact fields.",
  ],
  [
    "citygen-town-lab",
    "Maps, Terrain & Spatial",
    "Generate procedural three.js towns from one seed with districts, fly-through, JSON export.",
  ],
  [
    "immersive-map-lab",
    "Maps, Terrain & Spatial",
    "Fly WebGPU globe or flat map with terrain, buildings, GeoJSON overlay, and decluttered pins.",
  ],
  [
    "pascal-building-lab",
    "Maps, Terrain & Spatial",
    "Draw 2D wall plans with doors and windows, orbit WebGPU 3D viewer, import JSON, PNG snapshots.",
  ],
  [
    "terrain-studio",
    "Maps, Terrain & Spatial",
    "Control topographic WebGL terrain for real places or procedural shapes, export PNG settings.",
  ],
  [
    "audiocn-mixer",
    "Audio, Music & Voice",
    "Mix test tone, drum loop, mic, and local files with faders, pan, mute, solo, master meters.",
  ],
  [
    "openpiano-lab",
    "Audio, Music & Voice",
    "Play WebGL upright piano with biomechanical hands, eight classical MIDIs, local MIDI upload.",
  ],
  [
    "sonic-ui-kit",
    "Audio, Music & Voice",
    "Wire shadcn controls to React Bits sound recipes using synthesized playSound hooks, not files.",
  ],
  [
    "soundcn-board",
    "Audio, Music & Voice",
    "Trigger Kenney CC0 soundcn presets from compact slots with master mute until sound is enabled.",
  ],
  [
    "talking-marble-voice-lab",
    "Audio, Music & Voice",
    "Compare TalkingMarble React and web component orbs with palettes, mock audio, a11y toggles offline.",
  ],
  [
    "agent-swarm-lab",
    "UI Kits & Motion",
    "Wrap shadcn cards with Swarm and tune canvas agents that draw frames and type text.",
  ],
  [
    "allo-type-lab",
    "UI Kits & Motion",
    "Tweak the real Allo variable font axes, OpenType features, and UI personality presets offline.",
  ],
  [
    "ding-toast-lab",
    "UI Kits & Motion",
    "Trigger real Ding morphing toasts, timers, and promise helpers with live inspector readouts.",
  ],
  [
    "dissolve-dust-lab",
    "UI Kits & Motion",
    "Gallery of dissolve-ui scratch cards, swipe deletes, glossy buttons, toasts, dust sliders.",
  ],
  [
    "dotty-agent-mascot",
    "UI Kits & Motion",
    "Drive dotty-botty SVG mascot states from a simulated agent console with fake tool calls.",
  ],
  [
    "evangelion-ui-control-room",
    "UI Kits & Motion",
    "Static NERV-style dashboard built from pinned Evangelion UI shadcn registry components and themes.",
  ],
  [
    "glisse-glass-lab",
    "UI Kits & Motion",
    "Browse Glisse glass components with four style modes, backdrops, settings mock, FPS readout.",
  ],
  [
    "leather-wallet-playground",
    "UI Kits & Motion",
    "Configure MIT leather wallet cards with peek animation, URL state, up to eight swappable cards.",
  ],
  [
    "liquid-glass-controls",
    "UI Kits & Motion",
    "Tune liquid-glass refracting buttons, switches, and sliders over photo or gradient backdrops.",
  ],
  [
    "looseleaf-sketch-mode",
    "UI Kits & Motion",
    "Compare identical screens in plain shadcn versus Looseleaf hand-drawn registry sketch mode.",
  ],
  [
    "motionsites-skill-lab",
    "UI Kits & Motion",
    "Build three MotionSites hero sections from vendored skill references with framer-motion presets.",
  ],
  [
    "reanimate-motion-diff-lab",
    "UI Kits & Motion",
    "Walk record-to-verify motion loop with presets, spec tables, copy CSS, and drift curves.",
  ],
  [
    "uispace-motion-lab",
    "UI Kits & Motion",
    "Tune uispace 0.4.0 springs live; compare React and Web Component docks, tickers, rings, choropleth, and globe.",
  ],
  [
    "sakuga-vfx-lab",
    "UI Kits & Motion",
    "Gallery of Sakuga VFX web controls with global tuning, panel builder, katakana paint specimen.",
  ],
  [
    "sharingan-hero-gallery",
    "UI Kits & Motion",
    "Flip through five Sharingan registry heroes mixing WebGPU and DOM animated landing sections.",
  ],
  [
    "stageshow-moments",
    "UI Kits & Motion",
    "Bento of fictional brand moments using real Stageshow Stage and Act scripts from MIT kit.",
  ],
  [
    "tahoe-ui-agent-board",
    "UI Kits & Motion",
    "Gallery of pinned Tahoe UI 0.1.4 components plus offline mock-agent growth board handoff.",
  ],
  [
    "ui-sdk-behavior-lab",
    "UI Kits & Motion",
    "Demo Vercel UI SDK popup, selection, typeahead, dismiss, sortable helpers with ARIA inspector.",
  ],
  [
    "zen-sand-garden",
    "UI Kits & Motion",
    "Configure four Zen Sand UI custom elements with WebGL2 sand tray, signature PNG, fake agent run.",
  ],
  [
    "zriz-crop-studio",
    "UI Kits & Motion",
    "Crop photos with zriz straighten, aspect presets, before-after preview, PNG or JPEG export.",
  ],
  [
    "bklit-chart-studio",
    "Diagrams, Docs & Canvases",
    "Paste a dataset and compare area, candlestick, funnel, and radar charts with theme toggle.",
  ],
  [
    "flint-chart-lab",
    "Diagrams, Docs & Canvases",
    "Edit a Flint semantic spec and compile the same chart to Vega-Lite, ECharts, and Chart.js offline.",
  ],
  [
    "darkline-pdf-lab",
    "Diagrams, Docs & Canvases",
    "Open PDFs in-browser with Darkline WASM to highlight, edit forms, redact, save copies locally.",
  ],
  [
    "design-agent-brief-studio",
    "Diagrams, Docs & Canvases",
    "Type a brief, pick a brand kit, preview slide deck iframe, run checks, export HTML.",
  ],
  [
    "drawio-board",
    "Diagrams, Docs & Canvases",
    "Embed draw.io with templates, Mermaid import, localStorage saves, and PNG or SVG export.",
  ],
  [
    "drawsmith-stream-lab",
    "Diagrams, Docs & Canvases",
    "Stream simulated replies into progressive Mermaid, PlantUML, and draw.io diagrams with SVG export.",
  ],
  [
    "excaliflow-flow-lab",
    "Diagrams, Docs & Canvases",
    "Hand-drawn ExcaliFlow diagrams with animated flows, tabs, and PNG or WebM export offline.",
  ],
  [
    "extend-office-kit-lab",
    "Diagrams, Docs & Canvases",
    "Parse and view Word, Excel, and PowerPoint files locally with pinned Extend Office Kit packages.",
  ],
  [
    "stack-diagram-studio",
    "Diagrams, Docs & Canvases",
    "Parse a one-sentence stack into layered SVG architecture diagram with drag tiles and PNG export.",
  ],
  [
    "openpencil-node-studio",
    "Diagrams, Docs & Canvases",
    "Edit OpenPencil scene graphs with CanvasKit canvas, HTML import, variables, and DESIGN.md preview.",
  ],
  [
    "devl-dev-components",
    "Developer & Security Tools",
    "Showcase devl.dev JSON Explorer, Liquid Slider, File Tree, and Voice Note as a dev console.",
  ],
  [
    "diffusers-browser-lab",
    "Developer & Security Tools",
    "Exercise Hugging Face diffusers in-browser with WebGPU checks, checkpoints, IndexedDB gallery.",
  ],
  [
    "esp32sim-board-lab",
    "Developer & Security Tools",
    "Boot real esp32sim v0.4.0 WASM firmware with UART console, virtual LCD, GPIO trace, and presets.",
  ],
  [
    "export2-pipeline-lab",
    "Developer & Security Tools",
    "Inspect SVG, raster, GLB, and palette samples with export2-wasm; chain strip, recolor, resize; export in-browser.",
  ],
  [
    "hallmark-slop-lint-lab",
    "Developer & Security Tools",
    "Compare Hallmark sloplint results on sloppy versus cleaned landing fixtures across widths.",
  ],
  [
    "losat-blast-lab",
    "Developer & Security Tools",
    "Run LOSAT WebAssembly BLAST searches on bundled FASTA pairs with graphic summary alignments.",
  ],
  [
    "pqckit-vault-lab",
    "Developer & Security Tools",
    "Practice post-quantum encrypt, decrypt, sign, and verify in the browser with pqckit demos.",
  ],
  [
    "selfgraph-lab",
    "Developer & Security Tools",
    "Turn pasted text into an in-memory knowledge graph with supersession, BM25 retrieval, force layout.",
  ],
  [
    "svgt-component-forge",
    "Developer & Security Tools",
    "Convert SVG samples to framework components in-browser with @svgt/core transform toggles.",
  ],
  [
    "talktofit-exercise-lab",
    "Simulations & Worlds",
    "Browse 24 curated 3D lifts with muscle chips, mistake compare, and a mini workout queue.",
  ],
]

for (const [slug, category, description] of entries) {
  APP_CATALOG[slug] = { category, description }
}

export function catalogFor(slug) {
  const entry = APP_CATALOG[slug]
  if (entry) return entry
  return {
    category: FALLBACK_CATEGORY,
    description: "Open this browser playground and explore what it does in the live build.",
  }
}

export function categoryAnchorId(category) {
  return `cat-${category
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`
}