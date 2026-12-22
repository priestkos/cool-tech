import { describe, expect, test } from 'bun:test';
import { FramePacer } from './pacer.ts';

describe('frame pacer', () => {
  test('draws every refresh when the target is zero', () => {
    const pacer = new FramePacer();
    pacer.target = 0;
    expect(pacer.due(0)).toBe(true);
    expect(pacer.due(8)).toBe(true);
    expect(pacer.due(16)).toBe(true);
  });

  test('holds 60 fps by skipping refreshes that arrive too early', () => {
    const pacer = new FramePacer();
    pacer.target = 60;
    expect(pacer.due(0)).toBe(true);
    expect(pacer.due(8)).toBe(false);
    expect(pacer.due(16)).toBe(true);
  });

  test('draws immediately after a stall and after reset', () => {
    const pacer = new FramePacer();
    pacer.target = 60;
    expect(pacer.due(0)).toBe(true);
    expect(pacer.due(400)).toBe(true);
    pacer.reset();
    expect(pacer.due(408)).toBe(true);
  });
});
