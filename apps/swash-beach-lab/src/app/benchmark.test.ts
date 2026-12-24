import { describe, expect, test } from 'bun:test';
import { pickQuality } from './benchmark.ts';

const HD = 1920 * 1080;

describe('startup quality pick', () => {
  test('forces low quality on a software adapter', () => {
    expect(pickQuality(0.4, HD, true)).toBe('low');
  });

  test('maps load thresholds at a 1080p canvas', () => {
    expect(pickQuality(1.89, HD, false)).toBe('ultra');
    expect(pickQuality(1.9, HD, false)).toBe('high');
    expect(pickQuality(4.99, HD, false)).toBe('high');
    expect(pickQuality(5, HD, false)).toBe('medium');
    expect(pickQuality(13.99, HD, false)).toBe('medium');
    expect(pickQuality(14, HD, false)).toBe('low');
  });

  test('counts a larger canvas against the same GPU time', () => {
    expect(pickQuality(1.7, HD, false)).toBe('ultra');
    expect(pickQuality(1.7, HD * 4, false)).toBe('high');
  });
});
