import { describe, expect, test } from 'bun:test';
import { decodeBc7 } from './bc7.ts';

function writeBits(block: Uint8Array, pos: { bit: number }, value: number, bits: number): void {
  for (let i = 0; i < bits; i++) {
    if ((value >> i) & 1) block[pos.bit >> 3] |= 1 << (pos.bit & 7);
    pos.bit++;
  }
}

/** Solid mode-6 block: both endpoints equal, every index 0. */
function solidMode6(r: number, g: number, b: number, a: number): Uint8Array {
  const block = new Uint8Array(16);
  const pos = { bit: 0 };
  writeBits(block, pos, 0, 6);
  writeBits(block, pos, 1, 1);
  const channels = [r, g, b, a];
  for (let i = 0; i < 8; i++) writeBits(block, pos, channels[i >> 1] >> 1, 7);
  writeBits(block, pos, r & 1, 1);
  writeBits(block, pos, r & 1, 1);
  writeBits(block, pos, 0, 3);
  for (let i = 1; i < 16; i++) writeBits(block, pos, 0, 4);
  return block;
}

describe('BC7 software decode', () => {
  test('decodes a solid mode-6 block to the endpoint colour', () => {
    const out = decodeBc7(solidMode6(128, 64, 32, 16), 4, 4);
    expect(out.byteLength).toBe(4 * 4 * 4);
    for (let i = 0; i < 16; i++) {
      expect([...out.subarray(i * 4, i * 4 + 4)]).toEqual([128, 64, 32, 16]);
    }
  });

  test('clips a partial edge tile instead of writing past the mip', () => {
    const out = decodeBc7(solidMode6(10, 20, 30, 40), 2, 2);
    expect(out.byteLength).toBe(2 * 2 * 4);
    expect([...out.subarray(0, 4)]).toEqual([10, 20, 30, 40]);
  });

  test('rejects a mode our textures never write', () => {
    const mode0 = new Uint8Array(16);
    mode0[0] = 1;
    expect(() => decodeBc7(mode0, 4, 4)).toThrow('BC7 mode 0 is not used by our textures');
  });
});
