import { describe, expect, test } from 'bun:test';
import { random } from './layout.ts';

describe('layout random', () => {
  test('the same seed repeats and every draw stays in [0, 1)', () => {
    const a = random(20261215);
    const b = random(20261215);
    const first = [a(), a(), a(), a()];
    expect([b(), b(), b(), b()]).toEqual(first);
    expect(first.every((value) => value >= 0 && value < 1)).toBe(true);
    expect(random(1)()).not.toBe(random(2)());
  });
});
