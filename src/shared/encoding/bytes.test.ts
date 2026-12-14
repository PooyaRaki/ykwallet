import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeByte, fakeBytes } from '#src/testing/faker.ts';
import { readByte, concatBytes } from '#src/shared/encoding/bytes.ts';

describe('readByte', () => {
  it('reads a byte in range', () => {
    const expected = fakeByte();
    const before = fakeBytes(faker.number.int({ min: 0, max: 16 }));
    const bytes = Buffer.concat([before, Buffer.from([expected]), fakeBytes(faker.number.int({ min: 0, max: 16 }))]);
    expect(readByte(bytes, before.length)).toBe(expected);
  });

  it('throws past the end', () => {
    const bytes = fakeBytes(faker.number.int({ min: 0, max: 32 }));
    expect(() => readByte(bytes, bytes.length)).toThrow('Truncated card response');
  });

  it('throws on a negative index instead of reading from the end', () => {
    expect(() => readByte(fakeBytes(3), -1)).toThrow('Truncated card response');
  });

  it('throws on a non-integer index', () => {
    expect(() => readByte(fakeBytes(3), 1.5)).toThrow('Truncated card response');
    expect(() => readByte(fakeBytes(3), Number.NaN)).toThrow('Truncated card response');
  });
});

describe('concatBytes', () => {
  it('joins numbers and buffers in order', () => {
    const [first, last] = [fakeByte(), fakeByte()];
    const middle = fakeBytes(faker.number.int({ min: 0, max: 8 }));
    expect(concatBytes(first, middle, last)).toStrictEqual(Buffer.from([first, ...middle, last]));
  });

  it('returns an empty buffer without parts', () => {
    expect(concatBytes()).toStrictEqual(Buffer.alloc(0));
  });
});
