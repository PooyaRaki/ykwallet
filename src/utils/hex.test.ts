import { describe, expect, test as it } from 'bun:test';
import { bufferToBigInt, bufferToHex, formatTag, hexToBuffer, toPaddedHex } from './hex.ts';

describe('hex helpers', () => {
  it('bufferToHex', () => {
    expect(bufferToHex(Buffer.from([0, 0xab]))).toBe('0x00ab');
    expect(bufferToHex(Buffer.alloc(0))).toBe('0x');
  });

  it('hexToBuffer', () => {
    expect(hexToBuffer('0x00ab')).toEqual(Buffer.from([0, 0xab]));
  });

  it('toPaddedHex pads and accepts bigint', () => {
    expect(toPaddedHex(0xab, 4)).toBe('000000ab');
    expect(toPaddedHex(10n, 1)).toBe('0a');
    expect(toPaddedHex(0x12_34, 1)).toBe('1234');
  });

  it('converts big-endian bytes', () => {
    expect(bufferToBigInt(Buffer.from([1, 0]))).toBe(256n);
    expect(bufferToBigInt(Buffer.alloc(0))).toBe(0n);
  });

  it('formatTag pads to 2 upper-case hex digits, or 4 for a two-byte tag', () => {
    expect(formatTag(0x07)).toBe('07');
    expect(formatTag(0x4f)).toBe('4F');
    expect(formatTag(0x1_01)).toBe('0101');
    expect(formatTag(0x5f_50)).toBe('5F50');
  });
});
