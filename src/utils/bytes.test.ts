import { describe, expect, test as it } from 'bun:test';
import { concatBytes, readByte } from './bytes.ts';

describe('readByte', () => {
  it('reads a byte in range', () => {
    expect(readByte(Buffer.from([1, 2, 3]), 0)).toBe(1);
    expect(readByte(Buffer.from([1, 2, 3]), 2)).toBe(3);
  });

  it('throws past the end', () => {
    expect(() => readByte(Buffer.from([1]), 1)).toThrow('Truncated card response');
  });

  it('throws on a negative index instead of reading from the end', () => {
    expect(() => readByte(Buffer.from([1, 2, 3]), -1)).toThrow('Truncated card response');
  });

  it('throws on a non-integer index', () => {
    expect(() => readByte(Buffer.from([1, 2, 3]), 1.5)).toThrow('Truncated card response');
    expect(() => readByte(Buffer.from([1, 2, 3]), Number.NaN)).toThrow('Truncated card response');
  });
});

describe('concatBytes', () => {
  it('joins numbers and buffers in order', () => {
    expect(concatBytes(1, Buffer.from([2, 3]), 4)).toEqual(Buffer.from([1, 2, 3, 4]));
  });

  it('returns an empty buffer without parts', () => {
    expect(concatBytes()).toEqual(Buffer.alloc(0));
  });
});
