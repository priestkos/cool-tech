import { describe, expect, test } from 'bun:test';
import { sandLaw, type SandLaw } from './sandContact.ts';

function law(moisture: number, looseness: number): SandLaw {
  return sandLaw(moisture, looseness, { stiffness: 0, cohesion: 0, viscosity: 0, width: 0 });
}

describe('sand contact law', () => {
  test('makes damp packed sand firmer than dry or flooded sand', () => {
    const dry = law(0, 0);
    const damp = law(0.45, 0);
    const flooded = law(1, 0);
    expect(damp.stiffness).toBeGreaterThan(dry.stiffness);
    expect(damp.cohesion).toBeGreaterThan(dry.cohesion);
    expect(flooded.stiffness).toBeLessThan(damp.stiffness);
    expect(flooded.cohesion).toBeLessThan(damp.cohesion);
    expect(flooded.width).toBeLessThan(dry.width);
  });

  test('loosens strength and clamps looseness outside 0..1', () => {
    const packed = law(0.3, 0);
    const loose = law(0.3, 1);
    expect(loose.stiffness).toBeCloseTo(packed.stiffness * 0.3);
    expect(law(0.3, 4).stiffness).toBeCloseTo(loose.stiffness);
    expect(law(0.3, -2).stiffness).toBeCloseTo(packed.stiffness);
  });
});
