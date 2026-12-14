import { faker } from '@faker-js/faker';
import { fakeBytes } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { TWO_BYTE_TAG_MAX } from '#src/shared/encoding/encoding.constants.ts';
import {
  formatTag,
  bufferToHex,
  hexToBuffer,
  toPaddedHex,
  lowerCaseHex,
  bufferToBigInt,
} from '#src/shared/encoding/hex.ts';

describe('hex helpers', () => {
  it('bufferToHex and hexToBuffer round-trip, lower-case', () => {
    const bytes = fakeBytes(faker.number.int({ min: 1, max: 32 }));
    const hex = bufferToHex(bytes);
    expect(hex).toBe(`0x${bytes.toString('hex')}`);
    expect(hexToBuffer(hex)).toStrictEqual(bytes);
    expect(bufferToHex(Buffer.alloc(0))).toBe('0x');
  });

  it('lowerCaseHex lower-cases the digits only', () => {
    const digits = faker.string.hexadecimal({ length: 40, casing: 'upper', prefix: '' });
    expect(lowerCaseHex(`0x${digits}`)).toBe(`0x${digits.toLowerCase()}`);
  });

  it('toPaddedHex pads and accepts bigint', () => {
    const value = faker.number.int({ min: 0, max: 0xff });
    const width = faker.number.int({ min: 2, max: 8 });
    expect(toPaddedHex(value, width)).toBe(value.toString(16).padStart(width * 2, '0'));
    expect(toPaddedHex(BigInt(value), 1)).toBe(value.toString(16).padStart(2, '0'));
    expect(toPaddedHex(0x12_34, 1)).toBe('1234');
  });

  it('converts big-endian bytes', () => {
    const bytes = fakeBytes(faker.number.int({ min: 1, max: 32 }));
    expect(bufferToBigInt(bytes)).toBe(BigInt(`0x${bytes.toString('hex')}`));
    expect(bufferToBigInt(Buffer.alloc(0))).toBe(0n);
  });

  it('formatTag pads to 2 upper-case hex digits, or 4 for a two-byte tag', () => {
    const oneByte = faker.number.int({ min: 0, max: 0xff });
    const twoByte = faker.number.int({ min: 0x1_00, max: TWO_BYTE_TAG_MAX });
    expect(formatTag(oneByte)).toBe(oneByte.toString(16).toUpperCase().padStart(2, '0'));
    expect(formatTag(twoByte)).toBe(twoByte.toString(16).toUpperCase().padStart(4, '0'));
    expect(formatTag(0)).toBe('00');
    expect(formatTag(TWO_BYTE_TAG_MAX)).toBe('FFFF');
  });

  it.each([-1, 1.5, TWO_BYTE_TAG_MAX + 1, Number.NaN, Number.POSITIVE_INFINITY])('formatTag rejects %p', (tag) => {
    expect(() => formatTag(tag)).toThrow('Invalid data object tag');
  });
});
