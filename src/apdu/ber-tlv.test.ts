import { describe, expect, test as it } from 'bun:test';
import { assertProgress, findTlvValue, readBerLength } from './ber-tlv.ts';

function hex(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

describe('readBerLength', () => {
  it('reads the short form', () => {
    expect(readBerLength(hex('05'), 0)).toEqual({ valueLength: 5, valueOffset: 1 });
  });

  it('reads one- and two-byte long forms', () => {
    expect(readBerLength(hex('81 90'), 0)).toEqual({ valueLength: 0x90, valueOffset: 2 });
    // biome-ignore lint/style/useNumericSeparators: 0x102 mirrors the length bytes 01 02 under test.
    expect(readBerLength(hex('00 82 01 02'), 1)).toEqual({ valueLength: 0x102, valueOffset: 4 });
  });

  it('throws on the indefinite form', () => {
    expect(() => readBerLength(hex('80'), 0)).toThrow('indefinite');
  });

  it('throws on more than two length bytes', () => {
    expect(() => readBerLength(hex('83 00 00 01'), 0)).toThrow('too long');
  });

  it('rejects 84 FF FF FF F0 instead of returning a negative length', () => {
    expect(() => readBerLength(hex('84 FF FF FF F0'), 0)).toThrow();
  });

  it('throws when the length bytes are truncated', () => {
    expect(() => readBerLength(hex('82 01'), 0)).toThrow('Truncated');
    expect(() => readBerLength(hex(''), 0)).toThrow('Truncated');
  });
});

describe('findTlvValue', () => {
  it('finds a tag after skipping others', () => {
    expect(findTlvValue(hex('01 01 AA 02 02 BB CC'), 0x02)).toEqual(hex('BB CC'));
  });

  it('honours the start offset', () => {
    expect(findTlvValue(hex('01 01 AA 01 01 BB'), 0x01, 3)).toEqual(hex('BB'));
  });

  it('returns undefined when the tag is absent', () => {
    expect(findTlvValue(hex('01 01 AA'), 0x09)).toBeUndefined();
  });

  it('throws on a truncated element', () => {
    expect(() => findTlvValue(hex('01 05 AA'), 0x09)).toThrow('Truncated TLV');
  });

  it('throws instead of looping on a hostile length (01 84 FF FF FF FA 00 00)', () => {
    expect(() => findTlvValue(hex('01 84 FF FF FF FA 00 00'), 0x09)).toThrow();
  });
});

describe('assertProgress', () => {
  it('accepts forward movement', () => {
    expect(() => assertProgress(0, 1)).not.toThrow();
  });

  it('throws when the offset stays or moves back', () => {
    expect(() => assertProgress(3, 3)).toThrow('no progress');
    expect(() => assertProgress(3, 2)).toThrow('no progress');
  });
});
