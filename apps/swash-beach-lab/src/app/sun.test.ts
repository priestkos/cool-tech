import { afterEach, describe, expect, test } from 'bun:test';
import { moonAt, sunAt, usePlace } from './sun.ts';

afterEach(() => {
  usePlace();
});

describe('sun and moon positions', () => {
  test('the beach sun is highest near local noon and wraps azimuth into 0..360', () => {
    const morning = sunAt(8);
    const noon = sunAt(12);
    const evening = sunAt(18);
    expect(noon.elevation).toBeGreaterThan(morning.elevation);
    expect(noon.elevation).toBeGreaterThan(evening.elevation);
    expect(noon.azimuth).toBeGreaterThanOrEqual(0);
    expect(noon.azimuth).toBeLessThan(360);
    expect(sunAt(0).azimuth).toBeGreaterThanOrEqual(0);
    expect(sunAt(0).azimuth).toBeLessThan(360);
  });

  test('the moon trails the sun and a tropical noon sun stands higher', () => {
    expect(moonAt(18).elevation).not.toBe(sunAt(18).elevation);
    const beachNoon = sunAt(12).elevation;
    usePlace({ latitude: 5, noon: 12, south: 180 });
    expect(sunAt(12).elevation).toBeGreaterThan(beachNoon);
  });
});
