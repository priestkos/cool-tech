import { describe, expect, test } from 'bun:test';
import { hullShape, massOf, sphereShape, thin } from './hull.ts';

const CUBE = [
  0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0,
  0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1,
];
const CUBE_IDX = [
  0, 2, 1, 0, 3, 2,
  4, 5, 6, 4, 6, 7,
  0, 1, 5, 0, 5, 4,
  3, 7, 6, 3, 6, 2,
  0, 4, 7, 0, 7, 3,
  1, 2, 6, 1, 6, 5,
];

describe('convex hull mass', () => {
  test('measures a unit cube', () => {
    const mass = massOf(CUBE, CUBE_IDX);
    expect(mass.volume).toBeCloseTo(1);
    expect(mass.com[0]).toBeCloseTo(0.5);
    expect(mass.com[1]).toBeCloseTo(0.5);
    expect(mass.com[2]).toBeCloseTo(0.5);
  });

  test('flips inward winding so the hull volume stays positive', () => {
    const inward = CUBE_IDX.slice();
    for (let t = 0; t < inward.length; t += 3) {
      const swap = inward[t + 1];
      inward[t + 1] = inward[t + 2];
      inward[t + 2] = swap;
    }
    const shape = hullShape(CUBE, inward);
    expect(shape.volume).toBeCloseTo(1);
    expect(shape.sphere).toBe(false);
    expect(shape.contact.count).toBeGreaterThanOrEqual(8);
  });

  test('scales volume and inertia when the hull grows', () => {
    const grown = hullShape(CUBE, CUBE_IDX, 2);
    expect(grown.volume).toBeCloseTo(8);
    expect(grown.radius).toBeCloseTo(Math.hypot(1, 1, 1));
  });

  test('keeps a small point set and thins a dense one', () => {
    expect([...thin(CUBE)]).toEqual(CUBE);
    const dense = new Float32Array(60 * 3);
    for (let i = 0; i < 60; i++) {
      dense[i * 3] = Math.cos(i);
      dense[i * 3 + 1] = Math.sin(i);
      dense[i * 3 + 2] = i / 60;
    }
    expect(thin(dense, 12).length / 3).toBeLessThanOrEqual(12);
  });

  test('gives a solid sphere more concentrated inertia than a hollow one', () => {
    const solid = sphereShape(2, false);
    const hollow = sphereShape(2, true);
    expect(solid.volume).toBeCloseTo((4 / 3) * Math.PI * 8);
    expect(solid.inertia[0]).toBeCloseTo(solid.volume * 4 * (2 / 5));
    expect(hollow.inertia[0]).toBeGreaterThan(solid.inertia[0]);
    expect(solid.contact.count).toBe(15);
  });
});
