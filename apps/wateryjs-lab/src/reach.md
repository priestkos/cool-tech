# Steady reach currents

Import `bakeReach` from `reach.js` in a browser, worker or Node. It uses no
renderer, global state, randomness or external assets. Bake once when the
survey, bed or discharge changes. All distances are metres.

```js
import {bakeReach, stoneSection} from './reach.js'

const field = bakeReach({
  sections: [
    {s: 0, halfWidth: 2, depth: .4, bend: .18},
    {s: 4, halfWidth: 1, depth: .4},
    {s: 8, halfWidth: 2, depth: .4, bend: -.2}
  ],
  obstacles: [{s: 6, y: .3, radius: .25}],
  discharge: .62,
  columns: 25,
  maxStep: .3
})
```

Provide at least two cross sections in downstream order. Station `s` must
increase strictly. Use the same signed cross-stream axis throughout.
`halfWidth` must be positive. `depth` is nonnegative. The optional
`bend` biases conveyance towards the outer bank, positive towards positive
`y`, clamped to ±0.55. A `depthAt(s, y, halfWidth, depth)` callback may
replace the interpolated bed depth. Zero or negative samples are dry.
Obstacles use signed centre offset `y`, positive `radius` and optional
`resistance` from zero to one. One gives a solid core with a recovering wake.
Polygon obstacles are also accepted. They use `contours`, an array of closed
`[s, y]` rings; `stoneSection` builds these from a real indexed rock mesh at a
horizontal water level:

```js
const obstacle = stoneSection(position.array, index.array, matrixWorld.elements, waterLevel)
if (obstacle) obstacles.push(obstacle)
```

`stoneSection` applies the supplied Three.js column-major world matrix and
returns `null` when the level does not cut a nonzero section. Its coordinates
are `[world z, world x]`: downstream station first, cross-stream offset second.
For an instanced rock, pass the instance matrix composed with the mesh's world
matrix. The helper has no Three.js dependency and can run in a worker.

The default water supply is the median unobstructed survey area times
`speed` (0.52 m/s). Set `discharge` explicitly in m³/s to connect reaches.
The same flow crosses each sampled wet row. Local depth, bank friction and
obstructions determine its distribution. Changes in cumulative flux and
width steer water sideways. Cross-stream speed is limited to the magnitude
of downstream speed near discontinuities. A blocked row stops the entire
reach and returns `open: false`, zero velocity and zero travel distance.
The model assumes a prescribed surface and one connected channel. Resolve
islands, branches, changing water levels and breaking waves separately.

For surface recirculation, pass the packed map, a matching shoreline survey and the same stone sections to [stoneCurrent](../docs/rendering.md#foam-in-a-creek). It returns a separate field for rendering, including signed return flow behind a solid. Set `shedding: true` on `stoneCurrent` to derive release sites from wet contours. With this field installed, `water.sample(x, z, out, seconds)` includes the drifting vortices. `sampleCurrent` reads the steady map. The original reach arrays and section discharge remain available for other consumers.

## Reading the result

- `rows` includes every supplied station and subdivisions no longer than
  `maxStep` (default 0.4). Subdivisions tighten near small obstacles.
  `columns` defaults to 21. Choose enough columns to resolve the smallest
  obstacle across the channel. The limits are 4,096 rows and 3–129 columns.
- `first[k]` gives the row of survey section k. Row j stores `station[j]`,
  `half[j]` and `travel[j]`. For a mesh use
  `(first[k] + .5) / rows` as the longitudinal texture coordinate at
  section k. Clamp at both ends. Adjacent sections can share vertices.
- Cell i of row j is centred at
  `y = half[j] * (2 * (i + .5) / columns - 1)`. Its texture coordinate
  is `.5 + .5 * y / half[j]`. Read `depth`, `along` and `across` at
  `j * columns + i`. The two velocities are in m/s in the local station
  and positive cross-stream directions. Rotate them into the host chart
  before blending with local wakes.
- `foam` is a `Float32Array` aligned with `depth`, `along` and `across`; it
  stores a deterministic 0–1 narrow foam wake shed behind obstacles. Its paired
  transverse velocity produces a small, decaying counter-rotating wake while
  each row is renormalised to preserve the requested discharge.
- `flow` reports the common discharge. `travel` integrates water transit
  time multiplied by `speed`. Use `travel - speed * seconds` for moving
  patterns, wrapping the time offset by the spatial repeat in double
  precision. The mesh remains fixed.

Keep the packed texture and vertex coordinates in the renderer. The bake
arrays can then be released. The caller owns GPU resource disposal.
`test/reach.test.mjs` covers bends, constrictions, wakes, shallow banks,
blocked reaches and short intervals. `test/flow.test.mjs` checks a transformed
mesh section, discharge splitting, foam decay, wake curl and repeatability.
