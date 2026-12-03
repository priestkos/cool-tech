// Parameters are in SI units. X is east, -Z is north.
const OceanSpectrum = (() => {
  const size = 128;
  // Each patch is 24/size of the previous one. Neighbouring bands share a 1.5x band of
  // wavenumbers around a crossover at two thirds of the coarser band's Nyquist limit.
  const lengths = [384, 72, 13.5];
  const gravity = 9.81;
  const tau = 2 * Math.PI;
  const count = size * size;
  const gaussian = new Float32Array(count * lengths.length * 2);
  let seed = 0x9283ae72;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed + 0.5) / 4294967296;
  }
  for (let i = 0; i < gaussian.length; i += 2) {
    const radius = Math.sqrt(-2 * Math.log(random()));
    const phase = tau * random();
    gaussian[i] = radius * Math.cos(phase);
    gaussian[i + 1] = radius * Math.sin(phase);
  }

  function smoothstep(low, high, x) {
    const u = Math.min(1, Math.max(0, (x - low) / (high - low)));
    return u * u * (3 - 2 * u);
  }
  const crossover = lengths.map(length => Math.PI * size / (1.5 * length));
  // Complementary weights: the windows of all bands sum to one at every wavenumber.
  function bandWindow(band, k) {
    const below = band ? smoothstep(crossover[band - 1] / 1.5, crossover[band - 1] * 1.5, k) : 1;
    return below * (1 - smoothstep(crossover[band] / 1.5, crossover[band] * 1.5, k));
  }

  // ln Γ(x), Lanczos approximation with g = 7.
  const lanczos = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function logGamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
    x -= 1;
    let sum = lanczos[0];
    for (let i = 1; i < lanczos.length; i++) sum += lanczos[i] / (x + i);
    const t = x + 7.5;
    return 0.5 * Math.log(tau) + (x + 0.5) * Math.log(t) - t + Math.log(sum);
  }
  // Q(s) such that the integral of Q(s)·cos(θ/2)^(2s) over a full turn is one.
  function spreadingNorm(s) {
    return Math.exp(logGamma(s + 1) - logGamma(s + 0.5)) / (2 * Math.sqrt(Math.PI));
  }
  // Mitsuyasu-type spreading exponent: narrowest at the peak, broader on both sides.
  function spreadingExponent(ratio) {
    return Math.max(0.5, 1.5 * 9.77 * ratio ** (ratio < 1 ? 5 : -2.5));
  }
  // Residual energy kept for waves running against the wind.
  const upwind = 0.126;

  function generate({ speed, heading, fetchKm, wavelength, automatic }) {
    const wind = Math.max(speed, 0.01);
    const fetch = Math.max(100, fetchKm * 1000);
    const dimensionlessFetch = gravity * fetch / (wind * wind);
    const peak = automatic
      ? Math.max(0.855, 22 * dimensionlessFetch ** (-1 / 3)) * gravity / wind
      : Math.sqrt(tau * gravity / wavelength);
    const peakLength = tau * gravity / (peak * peak);
    const alpha = automatic ? 0.076 * dimensionlessFetch ** -0.22
      : 0.076 * (wind * peak / (22 * gravity)) ** 0.66;
    const angle = (heading % 360) * Math.PI / 180;
    const east = Math.sin(angle);
    const south = -Math.cos(angle);
    const pairs = new Float32Array(count * lengths.length * 4);
    for (const [band, length] of lengths.entries()) {
      const dk = tau / length;
      for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
        if ((!x && !z) || x === size / 2 || z === size / 2 || !speed) continue;
        const kx = (x < size / 2 ? x : x - size) * dk;
        const kz = (z < size / 2 ? z : z - size) * dk;
        const k = Math.hypot(kx, kz);
        const window = bandWindow(band, k);
        if (window === 0 || k >= size * dk / 2) continue;
        const omega = Math.sqrt(gravity * k);
        const ratio = omega / peak;
        const sigma = ratio < 1 ? 0.07 : 0.09;
        const bump = Math.exp(-0.5 * ((ratio - 1) / sigma) ** 2);
        const frequencyEnergy = alpha * gravity ** 2 / omega ** 5 *
          Math.exp(-1.25 / ratio ** 4) * 3.3 ** bump;
        // cos²(θ/2), where θ is the angle from the wind direction.
        const halfAngle = Math.max(0, Math.min(1, (1 + (kx * east + kz * south) / k) / 2));
        const s = spreadingExponent(ratio);
        const spread = spreadingNorm(s) * halfAngle ** s * (upwind + (1 - upwind) * halfAngle);
        const energy = frequencyEnergy * spread * omega / (2 * k * k) * dk * dk * window;
        // Each mode's two conjugate terms each carry the cell energy (Tessendorf convention).
        const scale = Math.SQRT1_2 * Math.sqrt(energy);
        const index = band * count + z * size + x;
        const mirror = band * count + ((size-z) % size) * size + (size-x) % size;
        pairs[4*index] = pairs[4*mirror+2] = gaussian[2*index] * scale;
        pairs[4*index+1] = pairs[4*mirror+3] = gaussian[2*index+1] * scale;
      }
    }
    return { pairs, peakLength };
  }
  return { size, lengths, generate, bandWindow, spreadingNorm, spreadingExponent };
})();
