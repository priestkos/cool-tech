import { describe, expect, test } from 'bun:test';
import {
  BALL_CLASSES,
  BALL_MOISTURE,
  ballClass,
  ballHold,
  bond,
  cohesion,
  culmann,
  digVolume,
  pourVolume,
  retained,
  REPOSE,
} from './law.ts';

describe('damp sand law', () => {
  test('bond stays off in dry sand and saturates once the beach is damp', () => {
    expect(bond(0)).toBe(0);
    expect(bond(0.03)).toBe(0);
    expect(bond(0.2)).toBe(1);
    expect(bond(0.5)).toBe(1);
    expect(bond(0.1)).toBeGreaterThan(0);
    expect(bond(0.1)).toBeLessThan(1);
  });

  test('cohesion is zero when dry and higher for packed sand than poured sand', () => {
    expect(cohesion(0, 0)).toBe(0);
    expect(cohesion(0.2, 0)).toBe(1000);
    expect(cohesion(0.2, 1)).toBeCloseTo(300);
    expect(cohesion(0.2, -1)).toBeCloseTo(2500);
  });

  test('a bank with almost no cohesion sits at the angle of repose', () => {
    expect(culmann(0, 1)).toBeCloseTo(Math.atan(REPOSE));
    expect(culmann(1, 1)).toBeCloseTo(Math.atan(REPOSE));
    expect(culmann(4000, 0.2)).toBeGreaterThan(Math.atan(REPOSE));
    expect(culmann(4000, 0.2)).toBeLessThanOrEqual(1.5533);
  });

  test('retained moisture falls as the sand sits higher above the water table', () => {
    expect(retained(-1)).toBe(retained(0));
    expect(retained(0)).toBeGreaterThan(retained(0.2));
    expect(retained(0.2)).toBeGreaterThan(retained(1));
  });

  test('dig and pour volumes scale with radius squared and time', () => {
    expect(digVolume(2, 0.5, 0.1)).toBeCloseTo(2 * 1.5 * 0.25 * 0.1);
    expect(pourVolume(2, 0.5, 0.1)).toBeCloseTo(2 * (Math.PI / 3) * 0.25 * 0.1);
  });

  test('ball classes span 2.5 cm to 12 cm and dry sand cannot hold a ball', () => {
    expect(BALL_CLASSES).toHaveLength(12);
    expect(BALL_CLASSES[0]).toBeCloseTo(0.025);
    expect(BALL_CLASSES[11]).toBeCloseTo(0.12);
    expect(ballClass(0.01)).toBe(0);
    expect(ballClass(0.2)).toBe(11);
    expect(ballClass(BALL_CLASSES[5])).toBe(5);
    expect(BALL_MOISTURE).toBe(0.08);
    expect(ballHold(0)).toBe(0);
    expect(ballHold(0.2)).toBeGreaterThan(ballHold(1));
  });
});
