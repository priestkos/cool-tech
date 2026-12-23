import { describe, expect, test } from 'bun:test';
import {
  coxMunk,
  depthFactor,
  dispersion,
  typicalFetch,
  whitecapCover,
  WindSpectrum,
} from './spectrum.ts';

describe('wind sea spectrum helpers', () => {
  test('dispersion rises with wavenumber and is slower in shallow water', () => {
    expect(dispersion(1, 20)).toBeGreaterThan(dispersion(0.2, 20));
    expect(dispersion(0.4, 0.4)).toBeLessThan(dispersion(0.4, 40));
  });

  test('the Kitaigorodskii factor is 1 in deep water and smaller on a shoal', () => {
    expect(depthFactor(0.2, 40)).toBe(1);
    expect(depthFactor(0.05, 0.4)).toBeLessThan(1);
    expect(depthFactor(0.05, 0.4)).toBeGreaterThan(0);
  });

  test('Cox-Munk slopes grow with wind and a slick lowers the total', () => {
    const breeze = coxMunk(5);
    const gale = coxMunk(12);
    expect(gale.total).toBeGreaterThan(breeze.total);
    expect(coxMunk(8, true).total).toBeLessThan(coxMunk(8).total);
  });

  test('typical fetch stays between 300 m and 200 km', () => {
    expect(typicalFetch(0.1)).toBe(300);
    expect(typicalFetch(4.5)).toBeCloseTo(2500);
    expect(typicalFetch(40)).toBe(200_000);
  });

  test('whitecap cover is zero in calm air and grows with wind', () => {
    expect(whitecapCover(0).total).toBe(0);
    expect(whitecapCover(12).total).toBeGreaterThan(whitecapCover(6).total);
    expect(whitecapCover(12).active).toBeLessThan(whitecapCover(12).total);
  });

  test('a coastal spectrum has a finite peak and fades far below it', () => {
    const sea = new WindSpectrum({ speed: 8, fetch: 20_000, depth: 12, spread: 1, film: 0 });
    expect(sea.peak).toBeGreaterThan(0);
    expect(Number.isFinite(sea.peak)).toBe(true);
    expect(sea.curvature(sea.peak)).toBeGreaterThan(sea.curvature(sea.peak * 0.05));
  });
});
