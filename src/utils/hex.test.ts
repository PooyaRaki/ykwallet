import { describe, expect, test as it } from 'bun:test';
import { bufferToBigInt, bufferToHex, hexToBuffer, toPaddedHex } from './hex.ts';

describe('hex helpers', () => {
  it('bufferToHex', () => {
    expect(bufferToHex(Buffer.from([0, 0xab]))).toBe('0x00ab');
    expect(bufferToHex(Buffer.alloc(0))).toBe('0x');
  });

  it('hexToBuffer', () => {
    expect(hexToBuffer('0x00ab')).toEqual(Buffer.from([0, 0xab]));
  });

  it('toPaddedHex pads and accepts bigint', () => {
    expect(toPaddedHex(0xab, 4)).toBe('0000'.concat('00ab'));
    expect(toPaddedHex(10n, 1)).toBe('0a');
    expect(toPaddedHex(0x12_34, 1)).toBe('1234');
  });

  it('converts big-endian bytes', () => {
    expect(bufferToBigInt(Buffer.from([1, 0]))).toBe(256n);
    expect(bufferToBigInt(Buffer.alloc(0))).toBe(0n);
  });
});
