import { describe, expect, test } from 'bun:test';
import { GRAVITY } from '../app/contracts.ts';
import {
  SWELL_HARMONICS,
  equalEnergyFrequencies,
  jonswap,
  spreadQuantile,
  spreadingAt,
  swellShape,
  wavenumber,
} from './longwaves.ts';

describe('long-wave CPU spectrum', () => {
  test('matches deep-water dispersion and stays finite in shallow water', () => {
    const omega = 1.2;
    const deep = wavenumber(omega, 80);
    expect(deep).toBeCloseTo((omega * omega) / GRAVITY, 3);
    const shallow = wavenumber(omega, 0.4);
    expect(shallow).toBeGreaterThan(deep);
    expect(Number.isFinite(shallow)).toBe(true);
  });

  test('returns a sine-like profile in deep water and a capped cnoidal profile on the shelf', () => {
    const sine = swellShape(0.05, 0.4, 20);
    expect(sine).toHaveLength(SWELL_HARMONICS);
    expect(sine[0]).toBeCloseTo(1, 2);
    expect(Math.abs(sine[1])).toBeLessThan(0.05);

    const peaked = swellShape(0.8, 0.5, 2.2);
    expect(peaked).toHaveLength(SWELL_HARMONICS);
    expect(peaked[0]).toBeLessThan(1);
    expect(peaked.reduce((sum, value, i) => (i % 2 === 0 ? sum + value : sum), 0)).toBeCloseTo(1);
  });

  test('zeros non-positive JONSWAP frequencies and peaks near f = 1', () => {
    expect(jonswap(0, 7)).toBe(0);
    expect(jonswap(-1, 7)).toBe(0);
    expect(jonswap(1, 7)).toBeGreaterThan(jonswap(0.85, 7));
    expect(jonswap(1, 7)).toBeGreaterThan(jonswap(1.25, 7));
  });

  test('spreads less off-peak and keeps quantiles inside -PI..PI', () => {
    expect(spreadingAt(1, 25)).toBe(25);
    expect(spreadingAt(0.5, 25)).toBeLessThan(25);
    expect(spreadQuantile(25, 0)).toBeCloseTo(-Math.PI, 1);
    expect(spreadQuantile(25, 0.5)).toBeCloseTo(0, 1);
    expect(spreadQuantile(25, 1)).toBeGreaterThan(spreadQuantile(25, 0.5));
    expect(spreadQuantile(25, 1)).toBeLessThanOrEqual(Math.PI);
  });

  test('places equal-energy frequencies inside the swell band and in order', () => {
    const freqs = equalEnergyFrequencies(7, 11);
    expect(freqs).toHaveLength(11);
    for (let i = 0; i < freqs.length; i++) {
      expect(freqs[i]).toBeGreaterThanOrEqual(0.85);
      expect(freqs[i]).toBeLessThanOrEqual(1.25);
      if (i) expect(freqs[i]).toBeGreaterThan(freqs[i - 1]);
    }
  });
});
