import { describe, expect, test as it } from 'bun:test';
import { MAX_KDF_ITERATION_OCTETS } from './card.constants.ts';
import {
  parseFirmwareVersion,
  parseKdfDo,
  parsePinValidForMultipleSignatures,
  parseSerial,
  parseTouchPolicy,
} from './card-data.ts';

function hex(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

describe('parseSerial', () => {
  it('reads bytes 10..13 of the AID as upper-case hex', () => {
    expect(parseSerial(hex('D2 76 00 01 24 01 03 04 00 06 1a 2b 3c 4d 00 00'))).toBe('1A2B3C4D');
  });

  it('rejects a wrong length or prefix', () => {
    expect(() => parseSerial(hex('D2 76 00 01 24 01 03 04 00 06 1a 2b 3c 4d 00'))).toThrow('Invalid AID');
    expect(() => parseSerial(hex('D2 76 00 01 24 02 03 04 00 06 1a 2b 3c 4d 00 00'))).toThrow('Invalid AID');
  });
});

describe('parseFirmwareVersion', () => {
  it('reads major.minor.patch', () => {
    expect(parseFirmwareVersion(hex('05 07 02'))).toEqual({ major: 5, minor: 7, patch: 2 });
  });

  it('rejects anything but 3 bytes', () => {
    expect(() => parseFirmwareVersion(hex('05 07'))).toThrow('Invalid firmware version');
  });
});

describe('parseTouchPolicy', () => {
  it.each([
    ['00 20', 'off'],
    ['01 20', 'on'],
    ['02 20', 'fixed'],
    ['03 20', 'cached'],
    ['04', 'cached-fixed'],
    ['05 20', 'unknown'],
    ['FF', 'unknown'],
    ['', 'unknown'],
  ] as const)('maps "%s" to %s', (data, policy) => {
    expect(parseTouchPolicy(hex(data))).toBe(policy);
  });

  it('returns unknown when the DO could not be read', () => {
    expect(parseTouchPolicy(undefined)).toBe('unknown');
  });
});

describe('PW status parsing', () => {
  it('reads the first PW status byte', () => {
    expect(parsePinValidForMultipleSignatures(hex('00 7F 7F 7F 03 00 03'))).toBe(false);
    expect(parsePinValidForMultipleSignatures(hex('01 7F 7F 7F 03 00 03'))).toBe(true);
  });

  it('rejects an empty or unexpected value', () => {
    expect(() => parsePinValidForMultipleSignatures(hex(''))).toThrow('Invalid PW status');
    expect(() => parsePinValidForMultipleSignatures(hex('02'))).toThrow('Invalid PW status');
  });
});

describe('parseKdfDo', () => {
  it('treats an absent, empty or 81 01 00 KDF-DO as none', () => {
    expect(parseKdfDo(undefined)).toEqual({ kind: 'none' });
    expect(parseKdfDo(hex(''))).toEqual({ kind: 'none' });
    expect(parseKdfDo(hex('81 01 00'))).toEqual({ kind: 'none' });
  });

  it('parses iterated-salted S2K with SHA-256', () => {
    const kdfDo = hex(
      '81 01 03 82 01 08 83 04 00 78 00 00 84 08 01 02 03 04 05 06 07 08 85 08 AA AA AA AA AA AA AA AA',
    );
    expect(parseKdfDo(kdfDo)).toEqual({
      kind: 'iterated-salted-s2k',
      hashAlgorithm: 'sha256',
      iterationCount: 0x78_00_00,
      pw1Salt: hex('01 02 03 04 05 06 07 08'),
    });
  });

  it('parses SHA-512 and copies the salt', () => {
    const kdfDo = hex('81 01 03 82 01 0A 83 04 00 00 10 00 84 08 01 02 03 04 05 06 07 08');
    const kdf = parseKdfDo(kdfDo);
    kdfDo.fill(0);
    expect(kdf).toEqual({
      kind: 'iterated-salted-s2k',
      hashAlgorithm: 'sha512',
      iterationCount: 0x10_00,
      pw1Salt: hex('01 02 03 04 05 06 07 08'),
    });
  });

  it('accepts an iteration count of exactly the cap', () => {
    const kdfDo = hex('81 01 03 82 01 08 83 04 10 00 00 00 84 08 01 02 03 04 05 06 07 08');
    expect(parseKdfDo(kdfDo)).toMatchObject({ iterationCount: MAX_KDF_ITERATION_OCTETS });
  });

  it('rejects an iteration count above the cap', () => {
    const kdfDo = hex('81 01 03 82 01 08 83 04 10 00 00 01 84 08 01 02 03 04 05 06 07 08');
    expect(() => parseKdfDo(kdfDo)).toThrow('KDF iteration count too large');
  });

  it.each([
    ['an unknown algorithm', '81 01 01'],
    ['a missing algorithm', '82 01 08'],
    ['a long algorithm', '81 02 00 00'],
    ['an unknown hash', '81 01 03 82 01 09 83 04 00 01 00 00 84 08 01 02 03 04 05 06 07 08'],
    ['a missing hash', '81 01 03 83 04 00 01 00 00 84 08 01 02 03 04 05 06 07 08'],
    ['a short count', '81 01 03 82 01 08 83 03 01 00 00 84 08 01 02 03 04 05 06 07 08'],
    ['a missing salt', '81 01 03 82 01 08 83 04 00 01 00 00'],
    ['a short salt', '81 01 03 82 01 08 83 04 00 01 00 00 84 07 01 02 03 04 05 06 07'],
    ['malformed TLV', '81 05 03'],
  ])('throws unsupported KDF on %s', (_name, data) => {
    expect(() => parseKdfDo(hex(data))).toThrow('unsupported KDF');
  });
});
