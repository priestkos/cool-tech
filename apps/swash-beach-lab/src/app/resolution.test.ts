import { describe, expect, test } from 'bun:test';
import { ResolutionGovernor, resolutionSteps } from './resolution.ts';

describe('adaptive resolution', () => {
  test('steps keep three quarters of the pixels down to the floor', () => {
    expect(resolutionSteps(0.75)).toEqual([1, 0.866, 0.75]);
    expect(resolutionSteps(1)).toEqual([1]);
    const deep = resolutionSteps(0.5);
    expect(deep[0]).toBe(1);
    expect(deep.at(-1)).toBe(0.5);
    expect(deep.length).toBeGreaterThan(3);
  });

  test('ignores hitch frames and invalid GPU samples', () => {
    const governor = new ResolutionGovernor();
    expect(governor.update(0)).toBe(false);
    expect(governor.update(400)).toBe(false);
    governor.measure(Number.NaN);
    governor.measure(-1);
    governor.measure(Number.POSITIVE_INFINITY);
    expect(governor.factor).toBe(1);
    expect(governor.level).toBe(0);
  });

  test('turning the governor off restores full resolution', () => {
    const governor = new ResolutionGovernor();
    governor.factor = 0.75;
    governor.enabled = false;
    expect(governor.update(16)).toBe(true);
    expect(governor.factor).toBe(1);
    expect(governor.level).toBe(0);
  });
});
