# Stained Glass Game VFX (three.js, WebGPU)

A real-time game VFX sequence that runs in the browser, built with three.js on WebGPU and TSL shaders, with a WebGL 2 fallback. It is one 15-second spell fight on a loop that you can pause, scrub and slow to quarter speed. Everything in it is in this repository to take apart and reuse: the shaders, two rigged characters with their animation clips, a Gothic hall and a sound track made in code.

## [See it live in your browser →](https://iamtechartist.com/stained-glass-game-vfx/)

Nothing to install. Open the link, press Enter, and it plays with sound.

[![A mage holds up a round stained-glass shield while rock spikes burst from the floor toward it. Click to see it live.](docs/preview.jpg)](https://iamtechartist.com/stained-glass-game-vfx/)

MIT License · by [Techartist](https://iamtechartist.com/)

## What is in it

**Effects**

- **Stained glass drawn in a shader.** Lancet windows, a rose window and a sword blade, each pattern drawn procedurally and baked once into textures that the glass, the floor light, the light shafts and the dust all read.
- **A shield made of about 150 shards.** A Voronoi-fractured disc that builds itself, cracks and sheds pieces under three impacts, shatters outward and re-forms as a sword.
- **Rock spikes.** Faceted basalt with magma veins, erupting in a wave, with craters, cracks, a fissure and a cut trench drawn in the floor's own shader.
- **A sword trail and a crescent slash**, with hit-stop and slow motion run from a second clock.
- **A mesh cut.** A skinned character is frozen and sliced along a plane, molten inside, and the upper half falls as a simulated rigid body.
- **Volumetric dust and light shafts.** Ray-marched noise puffs lit by the moon only where it gets through the windows.
- **Debris** with bounces worked out once at load, plus bloom and FXAA.
- **Sound with no audio files.** The whole track is synthesised in JavaScript, rendered once in a worker and locked to the picture.

Every effect is a function of time, so the time bar can jump to any moment.

**Assets**

- `public/models/mage.glb`: a rigged mage with 11 animation clips.
- `public/models/golem.glb`: a rigged stone golem with 7 animation clips.
- `public/models/hall.glb`: a five-bay Gothic hall with a rose wall, built by `blender/make_hall_kit.py`.
- `public/tex/stone_diff.jpg`: the stone grain, "Dark Rock" from [Poly Haven](https://polyhaven.com/a/dark_rock) (CC0).

## Run it

```
npm install
npm run dev        # http://127.0.0.1:5892
npm run build      # static files in dist/
```

It needs Node 20.19 or newer. It uses three.js 0.187 and Vite, and nothing else. It runs on WebGPU and falls back to WebGL 2 where WebGPU is missing; add `?webgl` to the address to force the fallback.

Controls: pause, play again, a time bar you can drag to any moment, quarter speed, and sound.

`node tools/sound.mjs out.wav` renders the sound track to a WAV file under Node and prints its cues and levels.

## The sequence

A fight in a Gothic hall at night, 15 seconds on a loop. The golem wakes on the dais, lifts both fists and brings them down. The dais splits, and a wave of rock spikes tears up the floor toward the mage. She throws up a shield of glass: a rose window that builds itself in front of her out of pieces poured from her hands. Three spikes lance into it. It cracks across, sheds pieces, and holds. She tears it apart. The blast breaks the spikes, and the pieces swirl up and lock into a stained-glass sword taller than the arches. In slow motion she brings it down, and a crescent of light leaves the blade. It runs down the nave, splitting the floor, and cuts the golem in two. His upper half slides off the cut and crashes onto the dais. The sword bursts into shards that stream into every window, and the hall fills with colour.

## How it is made

- **Two clocks** (`src/stage.js`): every beat has a time on the viewer's clock. The fight has its own clock, `pt(t)`, which stops for a moment just after each heavy hit and runs at a quarter speed through the swing. Everything that moves reads the fight's clock; the camera and the sound read the viewer's. Everything is a function of the time, so the time bar can jump anywhere.
- **The hall** (`blender/make_hall_kit.py`, run headless, writes `public/models/hall.glb`): five bays of two-light lancet windows with oculi, clustered piers, a pointed ribbed vault, the rose wall with its tracery, a three-step dais and two iron candle stands. The stone pattern (`src/hall.js`) is worked out from the world position, so the kit needs no UVs.
- **The windows** (`src/windows.js`): every pattern is drawn in a shader and baked once into textures. The glass, the moonlight on the floor and on the characters, the shafts in the air and the dust all read those same pictures. Each window fills from the sill up when the sword's shards reach it.
- **The spikes** (`src/rocks.js`): faceted shards of dark basalt with magma veins, in clusters, erupting one after another. Floor marks are drawn in the floor's own shader: craters with cracks, a fissure racing ahead of the wave, and the trench the crescent cuts. Each mark is skipped where it cannot reach.
- **The glass** (`src/shards.js`): the shield is about 150 Voronoi pieces of a disc, each a thin slab carrying its own part of the rose window's picture. Every piece follows one path decided at load: out of her hands into its place; buckled, rippled or knocked out by the lances (with cracks drawn from each strike); thrown out when she tears it apart; spiralled into its slot on the sword; and finally out of the sword into a window. The pieces are moved on the CPU in one buffer.
- **The sword** (`src/sword.js`): the blade's glass is drawn in its shader, with diamond quarries in lead, a line of jewels, a border of beads, and colours running from red at the guard to violet at the tip. It shows only as far as its pieces have arrived. Its guard is a small rose window. The same file holds the smear of the swing and the crescent, which is a flat sickle plus a glowing edge that faces the camera.
- **The cut** (`src/cleave.js`): at the moment the crescent reaches him, the golem's skinned body is frozen into a plain mesh and drawn twice, each half keeping one side of the cut plane. Through the cut you see the inside of the shell, molten. The rim burns white and cools, and cracks spread from it. The upper half is a rigid body: it slides down the slope of the cut, tips off and falls onto the dais. That is simulated once at load (gravity, contacts at every sample point, friction, a little bounce), and the landing time it finds drives the dust and the sound.
- **Debris and dust** (`src/fight.js`, `src/dust.js`): slabs of the floor and chunks of the spikes follow paths worked out once, with bounces, and come to rest lying flat. The dust is volumetric: each puff is a sphere of noise marched along the line of sight. It is lit by the moon only where the moon gets in (through the window pictures), shadowed by itself, and warmed by fire when fresh.
- **The characters** (`src/cast.js`): the mage and the golem, posed as a function of the fight's clock. Her shield thrust, her arms flung wide and her overhead slam are clips. His fists-up and slam are a blend of two clips. Hit reactions are coded on top.
- **Sound** (`src/sound.js`): synthesised in code and rendered once in a worker. It is a single track locked to the viewer's clock, with every sound tied to something on screen and a long stone-hall echo.

## License

MIT, see [LICENSE](LICENSE). It covers the code, the 3D models, the sound and the pictures: use them, change them and ship them, in personal or commercial work. Keep the license file with any copy you pass on.

The stone texture is CC0 from Poly Haven. The Techartist name and logo (the loading screen in `index.html` and the icons in `public/`) are not part of the license. Put your own in before you publish something built on this.
