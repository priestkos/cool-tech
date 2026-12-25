# Periodic waves and refracted light

WateryJS builds periodic wind waves in two steps. The spectrum assigns an energy budget to each range of wavelengths and spreads it around the wind heading. The atlas bake transforms the moving waves to height, slope and refracted light. Both steps run without a scene graph, assets or a DOM.

The optional `detailedBands` preset adds a 1.52 m tile with an independent phase stream, 64 frames over 2.4 seconds and a focal distance of 0.16 m. The resulting 256 layers require 16 MiB before mipmaps. The three scales overlap intentionally in this freshwater model.

Version 0.7 keeps the atlas channels, units and layer layout. Generated amplitudes and phases have changed. Rebuild cached atlases when upgrading. To replay a previous realization exactly, supply the saved `spectra` and matching band settings.

```js
import {waterBands} from './spectrum.js';
import {bakeWaveAtlas} from './wave-compute.js';

const bands = waterBands.map((band, i) => ({
  ...band, n: 64, frames: i ? 31 : 48
}));
const result = await bakeWaveAtlas({bands, seed: 493, backend: 'auto'});
const {data, layout} = result;
const start = layout.starts[1] * layout.layerBytes;
const firstRipple = data.subarray(start, start + layout.layerBytes);
```

## Preparing an atlas

`bakeWaveAtlas(options = {})` resolves to `{data, bands, layout, backend, adapter?, issue?}`. The returned `Uint8Array` owns its storage. The host can transfer its buffer, upload it to a texture array or keep it for surface samples. The modules keep no atlas cache. Each call snapshots the scalar band settings before yielding.

| Option | Default | Meaning |
| --- | --- | --- |
| `bands` | `waterBands` | Ordered nonempty array. All bands share a width. Frame counts and periods may differ. |
| `seed` | `0` | Unsigned 32-bit phase seed. Each signed wave vector has its own phase. Changing the seed preserves per-mode power. |
| `reverseWind` | `false` | Reverse the direction of the generated spectrum. |
| `spectra` | generated | One input Float32Array per band. Explicit inputs supersede seed and wind. Keep the arrays unchanged until completion. |
| `extraLayers` | `0` | Number of zero-filled layers after the final frame, reserved for the host. |
| `backend` | `'auto'` | Automatic selection skips fallback adapters and retries a failed GPU bake on the CPU. An error message is returned as `issue` on recovery. Use `'cpu'` for deterministic CPU bytes or `'webgpu'` to require WebGPU, including a software adapter if available. |
| `device` | acquired per job | Optional borrowed GPUDevice. The caller owns its lifetime. |
| `gpu` | `navigator.gpu` when available | Adapter provider, ignored when borrowing a device. Pass `null` to simulate an unavailable GPU. |
| `signal` | none | AbortSignal checked before work, between CPU frames and at WebGPU batch boundaries. |
| `onProgress` | none | Synchronous callback receiving completed and total wave frames in increasing order. Cancellation or an exception from this callback rejects the job. |

The CPU path is synchronous even when selected by the asynchronous entry point. Use a worker for interactive applications. GPU batches cover up to eight frames and reuse the same four compute pipelines and scratch buffers across every band. On completion, errors or cancellation, all temporary buffers are destroyed. A device acquired by the job is destroyed too. Borrowed devices stay available and the job leaves no event handlers attached.

## Band parameters

`waterBands`, `waves`, `ripples` and `waveEncoding` are frozen defaults. Copy the presets before making changes.

| Parameter | Long waves | Ripples | Unit |
| --- | ---: | ---: | --- |
| `band` | 0 | 1 | Spectrum and input channel, independent of atlas position |
| `n` | 128 | 128 | Square texture width, power of two from 8 to 256 |
| `length` | 26.4 | 5.82 | Metres per repeating tile |
| `period` | 6.4 | 5.6 | Seconds per full animation cycle |
| `frames` | 96 | 96 | Positive integer, including a single static frame |
| `focus` | 2.8 | 0.76 | Nonnegative reference bed depth in metres |
| `heightScale` | 700 | 5600 | Positive byte units per metre |

Changing tile length stretches wavelengths and updates dispersion while retaining the generated wave heights. Small grids shift the peak into their resolved range. To author a different energy distribution, supply complex amplitudes and integer harmonics directly. Harmonics and their products with the final frame index must fit signed 32-bit arithmetic. Choose a frame count above twice the largest significant harmonic to limit temporal aliasing. Small custom atlases may need a lower height scale to avoid clipping.

## Layout and playback

`waveLayout(bands, extraLayers)` returns `{n, starts, frames, layers, layerBytes, bytes}`. Offsets in `starts` count layers. `frames` excludes reserved layers, while `layers` includes them. Each layer has `4 * n * n` bytes in row-major order. The default two bands occupy 192 layers and 12 MiB. Check the target renderer's texture array limit before upload.

Use repeat wrapping in both horizontal directions and bilinear filtering. For band `i`, sample at `(x, z) / length` and let `f = fract(bandSeconds / period) * frames`. The composite uses three adjacent array slices about `j = floor(f + 0.5)`. For `d = f - j`, their quadratic B-spline weights are `0.5 * (0.5 - d)^2`, `0.75 - d^2` and `0.5 * (0.5 + d)^2`. For each offset in [-1, 0, 1], read `starts[i] + ((j + offset + frames) % frames)`. Keeping the modulo inside the band makes both value and first derivative continuous at the loop. The [surface and light clocks](../docs/rendering.md#surface-motion) select separate band times.

| Byte channel | Decode |
| --- | --- |
| R and G | Dimensionless x and z slopes `(byte - 128) / waveEncoding.slope` |
| B | Height in metres `(byte - 128) / band.heightScale` |
| A | Relative bed illumination `byte / waveEncoding.light`, with 1 representing a flat surface |

For normalized texture samples multiply by 255 before decoding. The discrete gradients use centred differences. Four refracted samples distribute light per cell. The GPU reads a short table of Fourier and phase rotations appended to the spectrum buffer and uses fixed-point atomic accumulation for repeatable deposition. Single-precision FFT and packing may differ from the CPU reference by one byte in the tested presets.

## Lower-level entry points

- `prepareSpectra(bands, {seed, reverseWind})` creates one Float32Array per band. Each frequency cell has four floats for real amplitude, imaginary amplitude, integer cycles per period and a reserved component.
- `makeSpectrum(band, seeds?)` generates a field or reads interleaved complex amplitudes from a supplied array of `4 * n * n` floats. Each cell stores `[real0, imag0, real1, imag1]`. The selected `band` chooses the pair.
- `bakeWaveAtlasCPU(fields?, extraLayers?, bands?, options?)` returns the packed bytes immediately. `bakeWaterCPU(field, band)` handles one band.
- `bakeWaveAtlasGPU(fields, bands?, onProgress?, extraLayers?, options?)` returns `{data, device}` or `null` if no supported adapter is available. The returned `device` contains descriptive vendor and architecture strings. `bakeWaterGPU(field, band, onProgress?, options?)` handles one band. These low-level calls surface device errors directly. Their progress callback receives the completed frame count.
