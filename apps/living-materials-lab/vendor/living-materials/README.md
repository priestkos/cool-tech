# Living Materials

Surfaces that grow, breathe, respond, transform, burst and rebuild themselves, in the browser.

Crystal, liquid metal, feathers, wings, scales, strands, gems and plain finishes, on shapes, words, logos, pictures, models, characters and ground. Raw WebGPU. No dependencies, no build step. MIT.

<!-- run: readme -->
```js
import { createStage, forms } from 'living-materials';

const stage = await createStage(document.querySelector('canvas'), { env: 'dusk', camera: { position: [0.6, 0.3, 7.5] } });
stage.add({
  form: forms.text('ALIVE'),
  material: { type: 'crystal', preset: 'amethyst' },
  fields: ['breathe', 'touch'],
});
```

One sentence holds the whole toolkit: a **form** is covered by a **material**, **fields** move it, on a **stage**.

## Start

```
node rig/serve.mjs
```

Open `/studio/` to make something without code, or any folder in `/examples/`. You need Node 20 or newer for the tools and a browser with WebGPU for the pages.

## What is here

| | |
| --- | --- |
| `src/` | the toolkit: the only folder your project needs |
| `studio/` | a page to compose, tune and export |
| `examples/` | finished, separate pieces to use, take apart and copy |
| `skills/living-materials/` | a skill for coding agents, with recipes and the full catalogue |
| `docs/` | [putting it into your project](docs/integrate.md), [performance](docs/performance.md) |
| `rig/` | tools to film, test and measure |
| `tests/` | the pages the tools test and measure with: `npm install`, then `npm test` |

## The fifteen examples

| | |
| --- | --- |
| [Lodework](examples/01-crystal-worlds/) | crystal worlds |
| [Knap](examples/02-mine-and-craft/) | mining and crafting |
| [Living Armour](examples/03-living-armour/) | a playable hero |
| [Small Hours](examples/04-light-puzzle/) | a puzzle of light |
| [Veyrolune](examples/05-jewellery/) | a jewellery configurator |
| [Sleeper](examples/06-product-finishes/) | product finishes |
| [Long Afternoon](examples/07-living-architecture/) | living architecture |
| [Ferrow Night Garden](examples/08-website-hero/) | a landing page |
| [Eclowen](examples/09-living-brand/) | a living brand |
| [The Same Sum](examples/10-data-sculpture/) | a data sculpture |
| [Relay](examples/11-material-transformations/) | material transformations |
| [The Deep End](examples/12-environmental-growth/) | growth over real surfaces |
| [Hullabaloo](examples/13-reactive-sculpture/) | a sculpture played by sound |
| [Critical Angle](examples/14-optics-lab/) | an optics lab |
| [Oddomat](examples/15-asset-forge/) | an asset forge |

## Good to know

- Tested in Chrome 159 on Windows with one AMD card. Safari, Firefox, phones and other cards have not been tried yet.
- The first start of an example takes between one and five seconds on that card while the browser compiles; longer on a busy computer. A still picture stands there until then.
- Brand, place and game names in the examples are invented and have not been checked against trade mark registers.

## License

MIT. See [LICENSE](LICENSE). What was made by others is listed in [CREDITS.md](CREDITS.md).
