import { describe, expect, test } from 'bun:test';
import { keyCaps } from './keys.ts';

describe('key caps', () => {
  test('splits chords and maps aliases', () => {
    expect(keyCaps('Shift+KeyW', 'en').map((cap) => cap.title)).toEqual(['Shift', 'W']);
    expect(keyCaps('esc', 'en')[0].title).toBe('Esc');
    expect(keyCaps('lmb', 'en')[0].icon).toBe('mouseLeft');
    expect(keyCaps(' ', 'de')[0].title).toBe('Leertaste');
  });

  test('swaps Y and Z on a German board', () => {
    expect(keyCaps('KeyY', 'en')[0].text).toBe('Y');
    expect(keyCaps('KeyY', 'de')[0].text).toBe('Z');
    expect(keyCaps('KeyZ', 'de')[0].text).toBe('Y');
  });
});
