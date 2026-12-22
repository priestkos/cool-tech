import { describe, expect, test } from 'bun:test';
import { clamp, finite, quaternionOf, rotationMatrix, smoothstep } from './math.ts';

describe('physics math', () => {
  test('clamps, smoothsteps, and rejects non-finite values', () => {
    expect(clamp(-2, 0, 1)).toBe(0);
    expect(clamp(4, 0, 1)).toBe(1);
    expect(clamp(0.4, 0, 1)).toBe(0.4);
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 2)).toBe(1);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(finite(1, 0, -3)).toBe(true);
    expect(finite(1, Number.NaN)).toBe(false);
    expect(finite(Number.POSITIVE_INFINITY)).toBe(false);
  });

  test('round-trips an identity quaternion through the rotation matrix', () => {
    const matrix = new Float64Array(9);
    rotationMatrix(matrix, 0, 0, 0, 1);
    expect([...matrix]).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    const q = quaternionOf(matrix);
    expect(q[0]).toBeCloseTo(0);
    expect(q[1]).toBeCloseTo(0);
    expect(q[2]).toBeCloseTo(0);
    expect(q[3]).toBeCloseTo(1);
  });
});
