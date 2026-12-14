import { faker } from '@faker-js/faker';
import { fakeBytes } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { findTlvValue, readBerLength, assertProgress } from '#src/core/apdu/ber-tlv.ts';

/**
 * Encodes one TLV element with a short-form length.
 *
 * @param {number} tag - Single-byte tag.
 * @param {Buffer} value - The value, at most 127 bytes.
 *
 * @returns {Buffer} Tag, length and value.
 */
function tlv(tag: number, value: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag, value.length]), value]);
}

describe('readBerLength', () => {
  it('reads the short form', () => {
    const length = faker.number.int({ min: 0, max: 0x7f });
    expect(readBerLength(Buffer.from([length]), 0)).toStrictEqual({ valueLength: length, valueOffset: 1 });
  });

  it('reads one- and two-byte long forms', () => {
    const oneByte = faker.number.int({ min: 0x80, max: 0xff });
    const twoByte = faker.number.int({ min: 0x1_00, max: 0xff_ff });
    expect(readBerLength(Buffer.from([0x81, oneByte]), 0)).toStrictEqual({ valueLength: oneByte, valueOffset: 2 });
    const twoByteForm = Buffer.from([0x00, 0x82, twoByte >> 8, twoByte & 0xff]);
    expect(readBerLength(twoByteForm, 1)).toStrictEqual({ valueLength: twoByte, valueOffset: 4 });
  });

  it('throws on the indefinite form', () => {
    expect(() => readBerLength(hexBytes('80'), 0)).toThrow('indefinite');
  });

  it('throws on more than two length bytes', () => {
    expect(() => readBerLength(Buffer.concat([hexBytes('83'), fakeBytes(3)]), 0)).toThrow('too long');
  });

  it('rejects 84 FF FF FF F0 instead of returning a negative length', () => {
    expect(() => readBerLength(hexBytes('84 FF FF FF F0'), 0)).toThrow();
  });

  it('throws when the length bytes are truncated', () => {
    expect(() => readBerLength(Buffer.concat([hexBytes('82'), fakeBytes(1)]), 0)).toThrow('Truncated');
    expect(() => readBerLength(Buffer.alloc(0), 0)).toThrow('Truncated');
  });
});

describe('findTlvValue', () => {
  const first = faker.number.int({ min: 1, max: 0x0e });
  const second = first + 1;
  const absent = first + 2;
  /**
   * Random value bytes.
   *
   * @returns {Buffer} 1 to 16 random bytes.
   */
  function value(): Buffer {
    return fakeBytes(faker.number.int({ min: 1, max: 16 }));
  }

  it('finds a tag after skipping others', () => {
    const wanted = value();
    expect(findTlvValue(Buffer.concat([tlv(first, value()), tlv(second, wanted)]), second)).toStrictEqual(wanted);
  });

  it('returns the first element when the tag repeats', () => {
    const wanted = value();
    expect(findTlvValue(Buffer.concat([tlv(first, wanted), tlv(first, value())]), first)).toStrictEqual(wanted);
  });

  it('returns undefined when the tag is absent', () => {
    expect(findTlvValue(tlv(first, value()), absent)).toBeUndefined();
  });

  it('throws on a truncated element', () => {
    const element = tlv(first, value());
    expect(() => findTlvValue(element.subarray(0, -1), absent)).toThrow('Truncated TLV');
  });

  it('throws instead of looping on a hostile length (01 84 FF FF FF FA 00 00)', () => {
    expect(() => findTlvValue(hexBytes('01 84 FF FF FF FA 00 00'), 0x09)).toThrow();
  });
});

describe('findTlvValue with multi-byte tags', () => {
  const value = fakeBytes(faker.number.int({ min: 1, max: 16 }));

  it.each([
    ['5F 52', 0x5f_52],
    ['7F 74', 0x7f_74],
    ['7F 66', 0x7f_66],
  ])('reads %s as one two-byte tag', (tag, number) => {
    const element = Buffer.concat([hexBytes(tag), Buffer.from([value.length]), value]);
    expect(findTlvValue(element, number)).toStrictEqual(value);
  });

  it('skips two-byte tags to find a single-byte one after them', () => {
    const data = Buffer.concat([
      hexBytes('5F 52 02'),
      fakeBytes(2),
      hexBytes('7F 74 03 81 01 20 73'),
      Buffer.from([value.length]),
      value,
    ]);
    expect(findTlvValue(data, 0x73)).toStrictEqual(value);
  });

  it('throws when the tag is cut off after its first byte', () => {
    expect(() => findTlvValue(hexBytes('5F'), 0x73)).toThrow('Truncated');
  });

  it('throws on a tag of more than two bytes', () => {
    expect(() => findTlvValue(hexBytes('5F 81 01 00'), 0x73)).toThrow('BER tag too long');
  });
});

describe('assertProgress', () => {
  const offset = faker.number.int({ min: 1, max: 1000 });

  it('accepts forward movement', () => {
    expect(() => assertProgress(offset, offset + faker.number.int({ min: 1, max: 100 }))).not.toThrow();
  });

  it('throws when the offset stays or moves back', () => {
    expect(() => assertProgress(offset, offset)).toThrow('no progress');
    expect(() => assertProgress(offset, faker.number.int({ min: 0, max: offset - 1 }))).toThrow('no progress');
  });
});
